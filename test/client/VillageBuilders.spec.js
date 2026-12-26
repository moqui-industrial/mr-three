// The scenery built in code (screen/threestatic/js/pure): sound triangles, faces that look outward, the sizes a layout counts
// on, and the limits of impl-initial 6.2. No server. One page holds the builders and the checks as `village`; a feature's body
// runs there and names every building that breaks a rule.
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage()
        page.setContent("<!doctype html><html><body></body></html>")
        page.evaluate(village, "/files/component/mr-three/screen/threestatic/js/pure/")
    }
})

let page
function holds(body) {
    const faults = page.evaluate(`(async () => {
        await (${body})(village)
        return village.faults.splice(0)
    })()`)
    assert.ok(!faults.length, faults.slice(0, 20).join("\n"))
}

async function village(at) {
    const modules = ["palette", "mesh", "house", "landmarks", "nature"].map(name => import(`${at}${name}.mjs`))
    const [palette, ...builders] = await Promise.all(modules)
    const {COLUMNS, ROLES, SHADES} = palette
    const faults = []
    const check = (ok, fault) => ok || faults.push(fault)
    /** Runs a check for each [name, value]. One that cannot be built is a fault of its own, and the rest go on. */
    const each = (entries, run) => {
        for (const [name, value] of entries) {
            try {
                run(name, value)
            } catch (err) {
                faults.push(`${name}: ${err.stack.split("\n").slice(0, 3).join("\n")}`)
            }
        }
    }
    const near = (value, wanted, within, what) => check(Math.abs(value - wanted) <= within, `${what}: ${value}, not ${wanted}`)
    const pointAt = (list, at) => [list[at * 3], list[at * 3 + 1], list[at * 3 + 2]]
    const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    const roleOf = (mesh, vertex) => ROLES[Math.floor(mesh.uvs[vertex * 2] * COLUMNS)]
    /** Equal all the way down: what a builder returns is numbers, texts, arrays and plain objects. */
    const same = (a, b) => {
        if (Object.is(a, b)) return true
        if (!a || !b || typeof a !== "object" || typeof b !== "object") return false
        const keys = Object.keys(a)
        return keys.length === Object.keys(b).length && keys.every(key => same(a[key], b[key]))
    }
    const refuses = (run, pattern, what) => {
        try {
            run()
        } catch (err) {
            return check(pattern.test(err.message), `${what} is refused with "${err.message}", not ${pattern}`)
        }
        check(false, `${what} is not refused`)
    }

    /** The first rule broken of those that hold for any arrays a builder returns, or "". */
    function unsound({positions, normals, uvs, indices, triangles, bounds}, limit) {
        const lists = [positions, normals, uvs]
        if (!lists.every(list => list instanceof Float32Array) || !(indices instanceof Uint32Array)) return "array types"
        const count = positions.length / 3
        if (!(triangles > 0) || indices.length !== triangles * 3) return `${triangles} triangles of ${indices.length} corners`
        if (normals.length !== positions.length || uvs.length !== count * 2) return "not as many normals and uvs as points"
        if (triangles > limit) return `${triangles} triangles of ${limit}`
        if (!lists.every(list => list.every(Number.isFinite))) return "a number is not finite"
        for (let at = 0; at < count; at++) {
            const long = Math.hypot(...pointAt(normals, at))
            if (Math.abs(long - 1) > 1e-5) return `normal ${at} is ${long} long`
            const [column, row] = [uvs[at * 2] * COLUMNS - 0.5, uvs[at * 2 + 1] * SHADES - 0.5]
            if (!Number.isInteger(column) || !Number.isInteger(row)) return `uv ${at} is not at a cell's middle`
            if (column >= ROLES.length || row >= SHADES) return `uv ${at} is outside the palette`
        }
        for (let at = 0; at < indices.length; at += 3) {
            const corners = indices.subarray(at, at + 3)
            if (corners.some(corner => corner >= count)) return `triangle ${at / 3} names a point that is not there`
            const [a, b, c] = [...corners].map(corner => pointAt(positions, corner))
            const across = cross(less(b, a), less(c, a))
            const area = Math.hypot(...across) / 2
            if (!(area > 1e-7)) return `triangle ${at / 3} has an area of ${area}`
            if (!(dot(across, pointAt(normals, corners[0])) / area / 2 > 0.9)) return `triangle ${at / 3} turns from its normal`
        }
        for (const axis of [0, 1, 2]) {
            let [low, high] = [Infinity, -Infinity]
            for (let at = axis; at < positions.length; at += 3)
                [low, high] = [Math.min(low, positions[at]), Math.max(high, positions[at])]
            if (Math.abs(bounds.min[axis] - low) > 1e-5 || Math.abs(bounds.max[axis] - high) > 1e-5)
                return `bounds of ${bounds.min[axis]} to ${bounds.max[axis]}, not ${low} to ${high}`
        }
        return ""
    }
    const sound = (mesh, name, limit) => {
        const fault = unsound(mesh, limit)
        check(!fault, `${name}: ${fault}`)
    }

    /**
     * Looks at a mesh from several sides above the ground, as three.js draws it, and measures what must not be seen, in
     * pixels of one view: `back`, the most of one face's backside, which is a hole or a face the wrong way round, and
     * `flicker`, where two faces of different paint lie within 2 mm, which a depth buffer cannot tell apart from afar.
     */
    function look({positions, normals, uvs, indices, bounds: {min, max}}, headings, size = 160) {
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
                const front = first.depth[pixel]
                if (behind.depth[pixel] > front + 0.002) count(backs, behind.face[pixel])
                const [one, two] = [indices[first.face[pixel]], indices[second.face[pixel]]]
                const apart = (front - second.depth[pixel]) * dot(pointAt(normals, one), toward)
                const level = dot(pointAt(normals, one), pointAt(normals, two)) > 0.999
                const samePaint = uvs[one * 2] === uvs[two * 2] && uvs[one * 2 + 1] === uvs[two * 2 + 1]
                if (apart < 0.002 && level && !samePaint) count(pairs, `${one} ${two}`)
            }
            worst.back = Math.max(worst.back, ...backs.values())
            worst.flicker = Math.max(worst.flicker, ...pairs.values())
        }
        return worst
    }
    /** Sound, and right to look at. A few points on the very edge of a face may go either way. */
    const looksRight = (mesh, name, headings = [0, 70, 140, 210, 290]) => {
        const {back, flicker} = look(mesh, headings)
        check(back <= 4, `${name}: the back of one face covers ${back} pixels`)
        check(flicker <= 4, `${name}: two faces of different paint share ${flicker} pixels`)
    }

    const houses = {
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
    window.village = Object.assign(
        {faults, check, each, near, pointAt, roleOf, same, refuses, sound, looksRight, houses: Object.entries(houses)},
        ...builders
    )
}

feature("a mesh places, turns, mirrors and joins, and random numbers follow the seed", {
    expect() {
        holds(({check, near, same, refuses, sound, looksRight, Mesh, meshOf, mergeParts, triangulate, randomOf}) => {
            const box = meshOf(mesh => mesh.box(0, 0, 0, 2, 3, 4, "stone"))
            sound(box, "box", 12)
            const corners = [[...box.bounds.min], [...box.bounds.max]]
            check(same(corners.flat(), [-1, 0, -2, 1, 3, 2]), `box: its corners are ${corners}`)
            const moved = meshOf(mesh => mesh.at(10, 0, 0, Math.PI / 2, () => mesh.append(box)))
            near(moved.bounds.max[0], 12, 1e-5, "turned about y, depth lies along x")
            const mirrored = meshOf(mesh => mesh.scale(-1, 1, 1).append(box))
            looksRight(mirrored, "mirrored box")
            const corner = [
                [0, 4, 0],
                [1, 4, 0],
                [1, 5, 0]
            ]
            const both = meshOf(mesh => mesh.scale(-1, 1, 1).append(box).face(corner, "stone"))
            sound(both, "mirrored box and face", 13)
            check(both.normals.at(-1) > 0.99, `a mirrored face looks away from where it looked: ${both.normals.slice(-3)}`)
            const row = mergeParts([
                {mesh: box, at: [0, 0, 0]},
                {mesh: box, at: [5, 0, 0], turn: 1}
            ])
            check(row.triangles === 24, `two boxes merged: ${row.triangles} triangles`)
            sound(row, "two boxes merged", 24)
            near(row.bounds.max[0], 5 + Math.cos(1) + 2 * Math.sin(1), 1e-5, "the second of two boxes merged, turned")
            const after = new Mesh().group(mesh => mesh.translate(1, 2, 3)).place([0, 0, 0])
            check(same(after, [0, 0, 0]), `a group leaves its transform behind: ${after}`)
            const shape = points => triangulate(points.split(" ").map(point => point.split(",").map(Number)))
            const hollow = shape("0,0 2,0 2,2 1,0.5 0,2").length
            check(hollow === 3, `a hollow shape: ${hollow} triangles`)
            refuses(() => shape("0,0 0,1 1,1 1,0"), /clockwise/, "a clockwise shape")
            const line = [0, 1, 2].map(x => [x, 0, 0])
            const {triangles} = meshOf(mesh => mesh.box(0, 0, 0, 1, 1, 1, "stone").face(line, "stone"))
            check(triangles === 12, `a face with no area is not left out: ${triangles} triangles`)

            const take = seed => {
                const random = randomOf(seed)
                return [random.next(), random.next(), random.between(5, 6)]
            }
            check(same(take(7), take(7)), "one seed gives two rows of numbers")
            check(!same(take(7), take(8)), "two seeds give one row of numbers")
            check(
                take("mill").every(value => value >= 0 && value <= 6),
                `a seed of text gives ${take("mill")}`
            )
        })
    }
})

feature("houses are sound and look outward, and no specification passes the triangle limit", {
    expect() {
        holds(({check, each, sound, looksRight, houses, buildHouse, HOUSE_LIMIT}) => {
            each(houses, (name, spec) => {
                const house = buildHouse(spec)
                sound(house, name, HOUSE_LIMIT)
                looksRight(house, name)
            })
            const ordinary = buildHouse().triangles
            check(ordinary > 1300 && ordinary < 1900, `the ordinary house has ${ordinary} triangles`)

            const most = {storeys: 2, pitch: 60, chimneys: 3, porch: true, shutters: true, quoins: true}
            const sizes = [
                {width: 4.6, depth: 4, bays: 2, windows: 1},
                {width: 18, depth: 14, bays: 7, windows: 2}
            ]
            const all = sizes.flatMap(size =>
                ["gable", "hip", "halfHip", "sawtooth", "double"].flatMap(roof =>
                    ["limewash", "stone", "timber", "plank"].map(walls => ({...size, roof, walls, ...most}))
                )
            )
            const named = all.map((spec, seed) => [`${spec.roof} of ${spec.walls}, ${spec.width} m`, {...spec, seed}])
            each(named, (name, spec) => {
                const {triangles} = buildHouse(spec)
                check(triangles <= HOUSE_LIMIT, `${name}: ${triangles} triangles of ${HOUSE_LIMIT}`)
            })
        })
    }
})

feature("a house has the sizes, the door and the paint of its specification", {
    expect() {
        holds(({check, each, near, same, pointAt, roleOf, houses, buildHouse, THRESHOLD}) => {
            /** The z of the first face someone meets who walks at a mesh from the street, toward -z, at x and y. */
            const frontAt = ({positions, indices}, x, y) => {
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
            each(houses, (name, spec) => {
                const house = buildHouse({...spec, chimneys: 0, porch: false})
                const [width, depth, eaves] = [spec.width ?? 7, spec.depth ?? 5, spec.storeys === 2 ? 5.6 : 3.7]
                check(same(house.footprint, [width, depth]), `${name}: a footprint of ${house.footprint}`)
                check(house.eaves === eaves, `${name}: eaves at ${house.eaves}, not ${eaves}`)
                const {min, max} = house.bounds
                const over = [-width / 2 - min[0], max[0] - width / 2, -depth / 2 - min[2]]
                check(
                    over.every(metres => metres > 0 && metres < 0.6),
                    `${name}: stands out ${over} m on its sides and behind`
                )
                check(min[1] > -0.03, `${name}: reaches ${min[1]} m under the ground`)
                near(max[1], house.top, 0.06, `${name}: top`)
                // The street wall is flat up to the eaves: its highest point at z = depth / 2 with nothing of the gable in it.
                const wall = {plank: "oak", stone: "stone"}[spec.walls] ?? "limewash"
                const heights = new Set()
                for (let at = 0; at < house.positions.length / 3; at++) {
                    const [x, y, z] = pointAt(house.positions, at)
                    if (Math.abs(z - depth / 2) < 1e-4 && Math.abs(Math.abs(x) - width / 2) < 1e-4 && roleOf(house, at) === wall)
                        heights.add(y.toFixed(3))
                }
                check(heights.has(eaves.toFixed(3)), `${name}: the wall's corners are at ${[...heights]}, not ${eaves}`)

                const {door} = house
                check(door.at[2] === depth / 2, `${name}: the door is at z ${door.at[2]}, not on the street side`)
                check(door.at[1] === THRESHOLD, `${name}: the door's foot is at ${door.at[1]}`)
                check(
                    door.height === 2.4 && same(door.facing, [0, 0, 1]),
                    `${name}: the door is ${door.height} m, to ${door.facing}`
                )
                check(Math.abs(door.at[0]) + door.width / 2 < width / 2, `${name}: the door is wider than the front`)
                const stopped = frontAt(house, door.at[0] + 0.05, 1.2) - door.at[2]
                if (spec.door === "counter" && spec.doorState !== "shuttered") {
                    check(stopped < -1, `${name}: something stands in the way in, at ${stopped}`)
                    return
                }
                check(stopped > 0 && stopped < 0.25, `${name}: the door is ${stopped} m before the wall`)
                if (spec.door === "counter") return
                // The leaf is of the door's color and stands in the door's opening.
                let [low, high, left, right] = [9, 0, 9, -9]
                for (let at = 0; at < house.positions.length / 3; at++) {
                    const [x, y, z] = pointAt(house.positions, at)
                    if (Math.abs(z - door.at[2] - 0.03) > 1e-4 || Math.abs(x - door.at[0]) > door.width / 2 + 0.01) continue
                    if (roleOf(house, at) !== "doorBlue") continue
                    ;[low, high, left, right] = [Math.min(low, y), Math.max(high, y), Math.min(left, x), Math.max(right, x)]
                }
                near(low, THRESHOLD, 1e-4, `${name}: the leaf's foot`)
                near(high - low, 2.4, 0.06, `${name}: the leaf's height`)
                near(right - left, door.width, 1e-3, `${name}: the leaf's width`)
            })
            const rise = 2.5 * Math.tan((38 * Math.PI) / 180)
            near(buildHouse({chimneys: 0}).top, 3.7 + rise, 0.3, "the ridge of a 38 degree roof over 5 m")
            near(buildHouse({chimneys: 0, ridge: "across"}).top, 3.7 + (rise * 7) / 5, 0.3, "the ridge across a 7 m front")

            const roles = {roofRole: "glass", trimRole: "foam", wallRole: "skinDark", timberRole: "hairLight", doorRole: "water"}
            for (const spec of [{}, {walls: "timber", storeys: 2, roof: "halfHip", porch: true}, {roof: "sawtooth"}]) {
                const house = buildHouse({...spec, ...roles, chimneys: 0})
                const found = new Set(Array.from({length: house.positions.length / 3}, (_, at) => roleOf(house, at)))
                const which = `painted by name, ${JSON.stringify(spec)}`
                for (const [field, role] of Object.entries(roles)) check(found.has(role), `${which}: ${field} is not used`)
                for (const role of ["roofOchre", "ironstone", "limewash", "doorBlue"])
                    check(!found.has(role), `${which}: ${role} is there though the specification names others`)
            }
        })
    }
})

feature("one seed gives one building, another seed another, and a bad specification is refused by its field's name", {
    expect() {
        holds(({check, each, same, refuses, ...builders}) => {
            const {buildHouse, buildBarn, buildGatehouse, buildEmblem, buildTree} = builders
            const names = "House Barn ClockHouse Gatehouse Mill Tree Shrub Flowerbed Hedge Cart Ridge".split(" ")
            each(
                names.map(name => [`build${name}`, builders[`build${name}`]]),
                (name, build) => {
                    const five = build({seed: 5})
                    check(same(five, build({seed: 5})), `${name}: one seed gives two`)
                    check(!same(five, build({seed: 6})), `${name}: two seeds give one`)
                }
            )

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
                refuses(() => buildHouse(spec), new RegExp(`house\\.${field}:`), `a house of ${field} ${spec[field]}`)
            refuses(() => buildBarn({width: 3}), /barn\.width/, "a barn 3 m wide")
            refuses(() => buildBarn({width: 14, tip: 7}), /barn\.tip/, "a barn with its hoist in the roof")
            refuses(() => buildGatehouse({gap: 3}), /gatehouse\.gap/, "a gate of 3 m")
            refuses(() => buildGatehouse({wall: 0.05}), /gatehouse\.wall/, "a gate with 5 cm of wall")
            refuses(() => buildEmblem("anvil"), /anvil/, "an emblem nobody drew")
            refuses(() => buildTree({height: 0}), /nature\.height/, "a tree of no height")
        })
    }
})

feature("landmarks are sound, look outward and have their sizes, their ways in and their moving parts in place", {
    expect() {
        holds(({check, each, near, same, sound, looksRight, LANDMARK_LIMIT, ...builders}) => {
            const {buildBarn, buildClockHouse, buildGatehouse, buildMill} = builders
            const whole = (name, mark, moving = {}) => {
                sound(mark, name, LANDMARK_LIMIT)
                looksRight(mark, name)
                let all = mark.triangles
                for (const [part, mesh] of Object.entries(moving)) {
                    sound(mesh, `${name}, ${part}`, 800)
                    // Only the rope is open, above in its pulley and below in the hook.
                    if (part !== "rope") looksRight(mesh, `${name}, ${part}`)
                    all += mesh.triangles
                }
                check(all <= LANDMARK_LIMIT, `${name} with its parts: ${all} triangles of ${LANDMARK_LIMIT}`)
            }
            const landmarks = {
                barn(name) {
                    const {sling, rope, slingAt, travel, footprint, bigDoor, door, ...barn} = buildBarn()
                    whole(name, barn, {sling, rope})
                    near(barn.bounds.max[1], 8, 0.01, `${name}: the hoist is the highest`)
                    const [, high, out] = slingAt
                    check(high > 7 && high < 8, `${name}: the rope hangs from ${high} m`)
                    check(out > footprint[1] / 2 + 3, `${name}: the rope hangs ${out - footprint[1] / 2} m from the wall`)
                    near(high - travel + sling.bounds.min[1], 0, 0.05, `${name}: the pan at the end of its travel`)
                    check(same(bigDoor.facing, [0, 0, 1]), `${name}: the big door faces ${bigDoor.facing}, not the water`)
                    check(same(door.facing, [0, 0, -1]), `${name}: the staff door faces ${door.facing}, not the land`)
                    near(rope.bounds.min[1], -1, 1e-6, `${name}: a metre of rope`)
                },
                "clock house"(name) {
                    const {hands, pivot, faces, dayTiles, ...clock} = buildClockHouse()
                    whole(name, clock, hands)
                    near(clock.bounds.max[1], 14, 0.01, `${name}: tip`)
                    check(same(pivot, faces[0].at), `${name}: the hands turn at ${pivot}, not on the face`)
                    const {hour, minute} = hands
                    const [long, short] = [minute, hour].map(hand => hand.bounds.max[1])
                    check(long > short && long > 0.9, `${name}: a minute hand of ${long} m, an hour hand of ${short} m`)
                    check(hour.bounds.min[2] > 0.06, `${name}: the hour hand is in the face`)
                    check(minute.bounds.min[2] > hour.bounds.max[2], `${name}: the minute hand is in the hour hand`)
                    check(dayTiles.length === 7, `${name}: ${dayTiles.length} day tiles`)
                    dayTiles.forEach(({at, size}, day) => {
                        const apart = day ? at[0] - dayTiles[day - 1].at[0] : Infinity
                        check(apart > size, `${name}: day tile ${day} is ${apart} m right of the one before it`)
                        check(at[1] < pivot[1] - 1.2, `${name}: day tile ${day} is on the face`)
                    })
                },
                gatehouse(name) {
                    whole(name, buildGatehouse())
                    for (const spec of [{}, {gap: 4.2}]) {
                        const {positions, gate} = buildGatehouse(spec)
                        let nearest = Infinity
                        // The caps of the towers lean in over the way, above everybody's head.
                        for (let at = 0; at < positions.length; at += 3)
                            if (positions[at + 1] < 3) nearest = Math.min(nearest, Math.abs(positions[at]))
                        check(nearest * 2 >= 4, `${name}: ${(nearest * 2).toFixed(2)} m clear of ${gate.width}`)
                    }
                },
                mill(name) {
                    const {wheel, wheelAt, wheelWidth, axis, footprint, ...mill} = buildMill()
                    whole(name, mill, {wheel})
                    const {min, max} = wheel.bounds
                    near(max[1] - min[1], 5, 0.1, `${name}: the wheel across`)
                    near(max[1] + min[1], 0, 1e-3, `${name}: the wheel about its middle`)
                    check(same(axis, [1, 0, 0]), `${name}: the wheel turns about ${axis}`)
                    const gap = wheelAt[0] - wheelWidth / 2 - footprint[0] / 2
                    check(gap > 0.2, `${name}: the wheel is ${gap} m from the wall`)
                }
            }
            each(Object.entries(landmarks), (name, run) => run(name))
        })
    }
})

feature("emblems, trees, shrubs and street furniture are sound, look outward and keep their sizes and limits", {
    expect() {
        holds(({check, each, near, sound, looksRight, EMBLEMS, buildEmblem, ...builders}) => {
            for (const name of ["coin", "hoist", "wheel", "scales", "press", "seal", "book", "hammer"])
                check(EMBLEMS.includes(name), `no emblem ${name}`)
            const emblems = EMBLEMS.map(name => [`emblem ${name}`, name])
            each(emblems, (what, name) => {
                const emblem = buildEmblem(name)
                sound(emblem, what, 500)
                looksRight(emblem, what)
                const {min, max} = emblem.bounds
                for (const axis of [0, 1]) {
                    const metres = max[axis] - min[axis]
                    check(metres > 1 && metres <= 1.45, `${what}: ${metres} m ${axis ? "high" : "wide"}`)
                }
                near(min[2], -0.5, 1e-6, `${what}: its arm`)
            })

            const {buildTree, buildShrub, buildFlowerbed, buildHedge, buildBench, buildLantern, buildCart, buildRidge} = builders
            const trees = [1, 2, 3, 4, 5, 6].map(seed => [`tree ${seed}`, seed])
            each(trees, (name, seed) => {
                const tree = buildTree({seed})
                sound(tree, name, 750)
                check(tree.triangles >= 500, `${name}: only ${tree.triangles} triangles`)
                near(tree.bounds.max[1], 6.5, 0.8, `${name}: its height`)
                looksRight(tree, name)
                sound(buildTree({seed, far: true}), `far ${name}`, 119)
            })
            const things = {
                shrub: () => buildShrub(),
                flowers: () => buildShrub({flowers: "paper"}),
                bed: () => buildFlowerbed(),
                hedge: () => buildHedge(),
                bench: () => buildBench(),
                "stone bench": () => buildBench({stone: true}),
                lantern: () => buildLantern(),
                cart: () => buildCart(),
                "cart of sacks": () => buildCart({load: "sacks"}),
                ridge: () => buildRidge()
            }
            each(Object.entries(things), (name, build) => {
                const thing = build()
                // A prop may have 500; the ridge is the whole skyline.
                sound(thing, name, name === "ridge" ? 700 : 500)
                looksRight(thing, name)
            })
            const wall = buildLantern({mount: "wall"})
            sound(wall, "wall lantern", 200)
            looksRight(wall, "wall lantern", [-60, 0, 60])
            check(wall.bounds.min[2] >= 0, `wall lantern: its back is at ${wall.bounds.min[2]}, in the wall`)
        })
    }
})
