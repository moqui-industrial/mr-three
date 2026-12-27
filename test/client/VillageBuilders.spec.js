// The scenery built in code (screen/threestatic/js/pure): sound triangles, faces that look outward, the sizes a layout counts
// on, and the limits of impl-initial 6.2, for the builders and for every building and thing of the town as its layout has them.
// No server. One page holds the builders and the checks as `village`; a feature's body runs there and names what breaks a rule.
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage()
        page.setContent("<!doctype html><html><body></body></html>")
        page.evaluate(village, "/files/component/mr-three/")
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
    const names = [
        "palette",
        "layout",
        "mesh",
        "house",
        "landmarks",
        "nature",
        "street",
        "scenery",
        "planting",
        "paths",
        "ribbon"
    ]
    const modules = names.map(name => import(`${at}screen/threestatic/js/pure/${name}.mjs`))
    const [palette, layout, ...builders] = await Promise.all(modules)
    const town = layout.readLayout(await (await fetch(at + "mod/millrace/world/exterior.json")).json())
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
            // a shade may lie between two rows, a role never between two columns
            if (Math.abs(column - Math.round(column)) > 1e-5) return `uv ${at} is between two roles`
            if (column >= ROLES.length || row < -1e-5 || row > SHADES - 1 + 1e-5) return `uv ${at} is outside the palette`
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
    function look({positions, normals, uvs, indices, bounds: {min, max}}, headings, heights, size = 96) {
        const middle = min.map((value, axis) => (value + max[axis]) / 2)
        const reach = Math.hypot(...less(max, min)) / 2
        const worst = {back: 0, flicker: 0}
        for (const [pitch, heading] of heights.flatMap(up => headings.map(turn => [up, turn]))) {
            const [a, b] = [(pitch * Math.PI) / 180, (heading * Math.PI) / 180]
            const toward = [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]
            const right = [Math.cos(b), 0, -Math.sin(b)]
            const up = cross(toward, right)
            const flat = []
            for (let at = 0; at < positions.length; at += 3) {
                const from = [positions[at] - middle[0], positions[at + 1] - middle[1], positions[at + 2] - middle[2]]
                flat.push([
                    ((dot(from, right) / reach + 1) * size) / 2,
                    ((dot(from, up) / reach + 1) * size) / 2,
                    dot(from, toward)
                ])
            }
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
                // most points have nothing close behind them
                if (!(front - second.depth[pixel] < 0.05)) continue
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
    const looksRight = (mesh, name, headings = [20, 200], heights = [10, 50]) => {
        const {back, flicker} = look(mesh, headings, heights)
        check(back <= 4, `${name}: the back of one face covers ${back} pixels`)
        check(flicker <= 4, `${name}: two faces of different paint share ${flicker} pixels`)
    }

    const houses = {
        ordinary: {},
        hip: {roof: "hip", walls: "stone", width: 8, depth: 6},
        halfHip: {roof: "halfHip", porch: true, chimneys: 2, width: 8, depth: 6},
        double: {roof: "double", door: "double", width: 10, depth: 7},
        sawtooth: {roof: "sawtooth", walls: "plank", chimneys: 0, width: 8, depth: 7},
        timber: {walls: "timber", storeys: 2, ridge: "across", width: 8, depth: 6},
        counter: {door: "counter", walls: "timber"},
        shut: {door: "counter", doorState: "shuttered"},
        arched: {door: "arched", doorState: "shuttered", storeys: 2, width: 9},
        least: {width: 3, depth: 3}
    }
    window.village = Object.assign(
        {
            faults,
            check,
            each,
            near,
            pointAt,
            roleOf,
            same,
            refuses,
            sound,
            looksRight,
            town,
            walkGrid: layout.walkGrid,
            houses: Object.entries(houses)
        },
        ...builders
    )
}

feature(
    "a mesh places, turns, mirrors and joins, one seed gives one building, and a bad specification is refused by its field's name",
    {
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
            holds(({check, each, same, refuses, ...builders}) => {
                const {buildHouse, buildBarn, buildGatehouse, buildEmblem, buildTree} = builders
                const names = "House Gatehouse Tree Hedge Garden".split(" ")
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
    }
)

feature(
    "houses and landmarks are sound, look outward, keep to the triangle limit, and have their sizes, ways in, paint and moving parts",
    {
        expect() {
            holds(({check, each, sound, looksRight, houses, buildHouse, HOUSE_LIMIT}) => {
                // the shapes the town has are looked at in the town
                const others = ["counter", "shut", "arched", "least"]
                each(houses, (name, spec) => {
                    const house = buildHouse(spec)
                    sound(house, name, HOUSE_LIMIT)
                    if (others.includes(name)) looksRight(house, name, [30], [10, 50])
                })
                const ordinary = buildHouse().triangles
                check(ordinary > 1300 && ordinary < 1900, `the ordinary house has ${ordinary} triangles`)

                // the largest house with all there is, under the roofs that take the most
                const most = {width: 18, depth: 14, bays: 7, windows: 2, storeys: 2, pitch: 60, chimneys: 3, walls: "timber"}
                each(
                    [
                        ["the largest sawtooth", "sawtooth"],
                        ["the largest double", "double"]
                    ],
                    (name, roof) => {
                        const {triangles} = buildHouse({...most, roof, porch: true, shutters: true, quoins: true})
                        check(triangles <= HOUSE_LIMIT, `${name}: ${triangles} triangles of ${HOUSE_LIMIT}`)
                    }
                )
            })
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
                        if (
                            Math.abs(z - depth / 2) < 1e-4 &&
                            Math.abs(Math.abs(x) - width / 2) < 1e-4 &&
                            roleOf(house, at) === wall
                        )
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
                    const leaf = spec.doorState === "shuttered" ? "bark" : "doorBlue"
                    // The leaf is of the door's color and stands in the door's opening.
                    let [low, high, left, right] = [9, 0, 9, -9]
                    for (let at = 0; at < house.positions.length / 3; at++) {
                        const [x, y, z] = pointAt(house.positions, at)
                        if (Math.abs(z - door.at[2] - 0.03) > 1e-4 || Math.abs(x - door.at[0]) > door.width / 2 + 0.01) continue
                        if (roleOf(house, at) !== leaf) continue
                        ;[low, high, left, right] = [Math.min(low, y), Math.max(high, y), Math.min(left, x), Math.max(right, x)]
                    }
                    near(low, THRESHOLD, 1e-4, `${name}: the leaf's foot`)
                    near(high - low, 2.4, 0.06, `${name}: the leaf's height`)
                    near(right - left, door.width, 1e-3, `${name}: the leaf's width`)
                })
                const rise = 2.5 * Math.tan((38 * Math.PI) / 180)
                near(buildHouse({chimneys: 0}).top, 3.7 + rise, 0.3, "the ridge of a 38 degree roof over 5 m")
                near(buildHouse({chimneys: 0, ridge: "across"}).top, 3.7 + (rise * 7) / 5, 0.3, "the ridge across a 7 m front")

                const roles = {
                    roofRole: "glass",
                    trimRole: "foam",
                    wallRole: "skinDark",
                    timberRole: "hairLight",
                    doorRole: "water"
                }
                for (const spec of [{}, {walls: "timber", storeys: 2, roof: "halfHip", porch: true}, {roof: "sawtooth"}]) {
                    const house = buildHouse({...spec, ...roles, chimneys: 0})
                    const found = new Set(Array.from({length: house.positions.length / 3}, (_, at) => roleOf(house, at)))
                    const which = `painted by name, ${JSON.stringify(spec)}`
                    for (const [field, role] of Object.entries(roles)) check(found.has(role), `${which}: ${field} is not used`)
                    for (const role of ["roofOchre", "ironstone", "limewash", "doorBlue"])
                        check(!found.has(role), `${which}: ${role} is there though the specification names others`)
                }
            })
            // the landmarks, with what of them moves
            holds(({check, each, near, same, sound, looksRight, LANDMARK_LIMIT, ...builders}) => {
                const {buildBarn, buildClockHouse, buildGatehouse, buildMill} = builders
                const whole = (name, mark, moving = {}) => {
                    sound(mark, name, LANDMARK_LIMIT)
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
                                if (positions[at + 1] < 2.2) nearest = Math.min(nearest, Math.abs(positions[at]))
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
    }
)

feature(
    "every building of the town with what its trade sets on it, every tree and every thing of the streets is sound and looks outward",
    {
        expect() {
            holds(({check, each, near, sound, looksRight, town, roleOf, EMBLEMS, buildBuilding, buildTree, ...builders}) => {
                const {buildBaskets, buildLoad, buildStanding, lightsOf, mergeParts, placed, streetParts, yardsOf} = builders
                const report = (id, err) => check(false, `${id}: ${err.message}`)
                each(
                    town.houses.map(house => [house.id, house]),
                    (name, house) => {
                        // each from one side, and from the other the next
                        const {mesh, moving, door, casts} = buildBuilding(house, {report})
                        sound(mesh, name, 5000)
                        looksRight(mesh, name, [house.number % 2 ? 30 : 210], [35])
                        for (const part of moving) if (part.mesh) sound(part.mesh, `${name}, ${part.name}`, 800)
                        // the sign of its trade is more than the building and its flowers; a double gable is a sign by itself
                        if (!house.build.kind && house.emblem !== "gables")
                            check(mesh.triangles > casts + 60, `${name}: nothing shows that it is ${house.emblem}`)
                        // whoever comes to a door by the layout stands before the one that is drawn
                        const [x, , z] = door ? placed(house, door.at) : [house.doorAt[0], 0, house.doorAt[1]]
                        const off = Math.hypot(x - house.doorAt[0], z - house.doorAt[1])
                        check(off < 0.1 + (house.ahead || 0), `${name}: its door is ${off} m from where the layout has it`)
                    }
                )
                const [first] = town.houses.filter(({build}) => !build.kind),
                    told = []
                const broken = {...first, get district() { throw new Error("no such place") }} // prettier-ignore
                const {triangles} = buildBuilding(broken, {report: id => told.push(id)}).mesh
                check(told.length === 1 && triangles > 500, `a trade that fails: ${told} is told, ${triangles} triangles stand`)
                each(
                    EMBLEMS.map(name => [`emblem ${name}`, name]),
                    (what, name) => {
                        const {min, max} = builders.buildEmblem(name).bounds
                        for (const axis of [0, 1]) {
                            const metres = max[axis] - min[axis]
                            check(metres > 1 && metres <= 1.5, `${what}: ${metres} m ${axis ? "high" : "wide"}`)
                        }
                    }
                )

                const kinds = new Map()
                const doors = state => new Map(town.houses.map(({id}) => [id, state]))
                for (const part of streetParts(town, doors("open"))) kinds.set(part.kind, part)
                kinds.set("wall, shut", streetParts(town, doors("shuttered")).at(-1))
                const built = {}
                each([...kinds], (name, {build}) => {
                    const {mesh} = (built[name] = build())
                    sound(mesh, name, 3000)
                    looksRight(mesh, name, name === "wall" ? [210] : [30], [35])
                })
                // the wall of the works stands along its line in the plan, and one can walk through where its arches are
                const [works] = town.walls,
                    stone = mergeParts(streetParts(town, doors("open")).filter(({kind}) => kind === "wall").map(({build}) => build())), // prettier-ignore
                    ends = [0, 1].map(axis => [Math.min, Math.max].map(pick => pick(...works.line.map(at => at[axis]))))
                check(
                    ends.flat().every((end, at) => Math.abs(end - stone.bounds[at % 2 ? "max" : "min"][at < 2 ? 0 : 2]) < 1),
                    `the wall reaches from ${stone.bounds.min} to ${stone.bounds.max}`
                )
                for (const {id, at: [x, z]} of works.arches)
                    for (let at = 0; at < stone.positions.length; at += 3)
                        if (stone.positions[at + 1] > 0.3 && stone.positions[at + 1] < 2 && Math.hypot(stone.positions[at] - x, stone.positions[at + 2] - z) < 1.2) { check(false, `stone in ${id}`); break } // prettier-ignore
                // the table by the gate has the river in the east of its map, and the slate roofs of the works in the north
                const pointsOf = (mesh, role) => Array.from({length: mesh.positions.length / 3}, (_, at) => at).filter(at => roleOf(mesh, at) === role).map(at => [mesh.positions[at * 3], mesh.positions[at * 3 + 2]]), // prettier-ignore
                    [river, slate] = ["water", "roofSlate"].map(role => pointsOf(built["map-table"].mesh, role))
                check(river.length > 0 && river.every(([x]) => x > 0) && slate.length > 0 && slate.every(([, z]) => z < 0), "the map on the table is turned round") // prettier-ignore
                const [open, shut] = [built.wall, built["wall, shut"]].map(({mesh}) => mesh.positions)
                check(open.some((value, at) => value !== shut[at]), "the arches of the works stand open while every house there is shut") // prettier-ignore
                const lights = ["open", "shuttered"].map(state => lightsOf(town, doors(state)).length),
                    ways = town.houses.filter(({app}) => app).length + town.walls.flatMap(({arches}) => arches).length
                check(lights[0] - lights[1] === ways, `light falls from ${lights[0] - lights[1]} ways that open, of ${ways}`)
                const yards = yardsOf(town)
                check(
                    yards.length > 0 && yards.length === town.objects.filter(({kind}) => kind === "yard").length,
                    `${yards.length} yards are told`
                )
                for (const yard of yards) {
                    const beside = town.objects.find(
                        ({kind, at}) => kind === "yard" && Math.hypot(at[0] - yard.at[0], at[1] - yard.at[1]) < 0.01
                    )
                    check(
                        beside && beside.size.join() === yard.size.join(),
                        `${yard.id}: the layout has none at ${yard.at}, ${yard.size}`
                    )
                }

                for (const seed of [1, 2, 3]) {
                    const tree = buildTree({seed})
                    sound(tree, `tree ${seed}`, 600)
                    near(tree.bounds.max[1], 6.5, 0.8, `tree ${seed}: its height`)
                    looksRight(tree, `tree ${seed}`, [30], [20])
                }
                for (const [far, most] of [[true, 130], ["woods", 260]]) sound(buildTree({seed: 4, far}), `a tree seen from far, ${far}`, most) // prettier-ignore

                // what waits, by its level: more in the basket and on the sling as the count grows, and nothing for nothing
                const [door] = town.houses.filter(({app}) => app)
                const basket = mark => buildBaskets(town, new Map([[door.id, mark]]))
                const levels = [1, 3, 12].map(count => basket({count}))
                levels.forEach((mesh, at) => sound(mesh, `basket ${at}`, 700))
                check(
                    levels.every(({triangles}, at) => !at || triangles > levels[at - 1].triangles),
                    "a fuller basket shows no more"
                )
                sound(basket({count: 0, failed: true}), "a trestle", 500)
                check(
                    basket({count: 0}) === null &&
                        buildLoad({state: "zero", value: 0}) === null &&
                        buildLoad(null) === null &&
                        buildStanding(town) === null,
                    "nothing waits and something shows"
                )
                const loads = [1, 5, 20].map(value => buildLoad({state: "ok", value}).triangles)
                check(loads[0] < loads[1] && loads[1] < loads[2], `the sling carries ${loads} triangles`)

                // what stands in the street: more on a cart as more waits, by what is usual there where that is known, and each look its own
                const standing = (more, day) => buildStanding(town, {handoffs: more ? [{cart: "cart-landing", state: "ok", ...more}] : [], day})?.mesh // prettier-ignore
                const sizes = [{value: 4}, {value: 19}, {value: 20}, {value: 20, late: 9}].map(one => standing(one).triangles)
                check(sizes.every((size, at) => !at || size > sizes[at - 1]), `a cart is loaded with ${sizes} triangles`) // prettier-ignore
                const usual = [[29, 0], [30, 1], [60, 1], [61, 2]].map(([value, step]) => standing({value, normal: {low: 30, high: 60}}).triangles === sizes[step]) // prettier-ignore
                check(usual.every(Boolean), `a cart is loaded by what is usual: ${usual}`)
                check(standing({state: "zero", value: 0}) === undefined, "nothing waits and a cart is loaded")
                const looks = {flag: standing({value: null}), failed: standing({state: "failed"}), fair: standing(undefined, {events: [{}]}), holiday: standing(undefined, {holiday: {}})} // prettier-ignore
                for (const [name, mesh] of Object.entries(looks)) sound(mesh, `the street, ${name}`, 1200)
                check(new Set(Object.values(looks).map(({triangles}) => triangles)).size === 4, "two looks are one")
                // where a reading failed the trestle stands, which nothing else has there
                const unread = {state: "failed", value: null}
                const without = {month: {terrace: {month: unread}}, checks: {terrace: {checks: unread}}, jobs: {jobs: {lists: [unread, {state: "zero"}]}}} // prettier-ignore
                for (const [name, street] of Object.entries(without)) {
                    const {mesh} = buildStanding(town, street) || {}
                    check(mesh, `the ${name} could not be read, and nothing shows it`)
                    if (mesh) sound(mesh, `the ${name} that could not be read`, 500)
                }
                const heaps = {state: "ok", value: 50, late: 9}
                const all = buildStanding(town, {
                    handoffs: town.objects.filter(({kind}) => kind === "handcart").map(({id}) => ({cart: id, ...heaps})),
                    jobs: {lists: [unread], slips: Array(9).fill({late: true}), more: 5},
                    terrace: {organization: {name: "Mill"}, month: heaps, checks: heaps},
                    signs: town.objects.filter(({kind}) => kind === "sign").map(({id}) => ({place: id, value: -8888888}))
                })
                sound(all.mesh, "all that stands in the street", 6000)
                looksRight(all.mesh, "all that stands in the street", [30], [35])
            })
            // the paths of the business in the paving: flat, looking up, in no house, and a plate for each stop where one can stand
            holds(({check, town, pathsOf, shownOf, laid, arrowsOf, walkGrid, buildRibbon, platesOf, OVER, SIZES}) => {
                const offered = pathsOf(town),
                    lay = chosen => laid(shownOf(offered, chosen), town),
                    all = lay(offered.map(({id}) => id)),
                    inHouse = (x, z) => town.houses.find(({box: {min, max}, gate}) => !gate && x > min[0] && x < max[0] && z > min[1] && z < max[1]) // prettier-ignore
                const [near, far, dark] = [{}, {far: true}, {dark: true}].map(how => buildRibbon(all, town, how))
                for (const [name, {positions, colors, indices, triangles, bounds}] of Object.entries({near, far})) {
                    check(triangles > 2000 && triangles <= 8000, `the ribbon from ${name}: ${triangles} triangles`)
                    check(positions.every(Number.isFinite) && colors.every(part => part >= 0 && part <= 1), `the ribbon from ${name}: numbers`) // prettier-ignore
                    check(bounds.min[1] === OVER && bounds.max[1] === OVER, `the ribbon from ${name} is not flat`)
                    let [down, inside] = [0, new Set()]
                    for (let at = 0; at < indices.length; at += 3) {
                        const [a, b, c] = [0, 1, 2].map(corner => positions.subarray(indices[at + corner] * 3))
                        if ((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) <= 0) down++
                        const house = inHouse(a[0], a[2])
                        if (house) inside.add(house.id)
                    }
                    check(!down, `the ribbon from ${name}: ${down} triangles look down`)
                    check(!inside.size, `the ribbon from ${name} runs into ${[...inside]}`)
                }
                check(
                    near.colors.some((part, at) => part !== dark.colors[at]),
                    "the ribbon is the same by night"
                )
                check(buildRibbon([], town) === null && buildRibbon(null, town) === null, "a ribbon of no path")
                // with no plate there, the large triangles are those of the arrowheads: two of each and two of its edge
                const farOf = paths => buildRibbon(paths, town, {far: true}),
                    bare = farOf(all.map(path => ({...path, stops: []}))),
                    corner = at => bare.positions.subarray(bare.indices[at] * 3),
                    large = Array.from({length: bare.triangles}, (_, at) => [0, 1, 2].map(next => corner(at * 3 + next))).filter(
                        ([a, b, c]) => Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) > 1
                    ).length,
                    arrows = all.flatMap(({legs}) => legs.flatMap(({parts}) => parts)).reduce((sum, part) => sum + arrowsOf(part, part.line).length, 0) // prettier-ignore
                check(arrows > 0 && large === arrows * 4, `${large} triangles for ${arrows} arrowheads`)
                // what is painted last is the number, upright from high up: 8 points of a square plate and its edge come before it
                const square = all.find(({mark}) => mark === "bale"),
                    before = farOf([{...square, stops: []}]).positions.length + 8 * 3
                const highOf = number => {
                    const {positions} = farOf([{...square, stops: [{...square.stops[0], number}]}]),
                        up = positions.subarray(before).filter((_, at) => at % 3 === 2)
                    return Math.max(...up) - Math.min(...up)
                }
                const [eight, ...lined] = [8, 6, 9].map(highOf)
                check(eight > SIZES.far.digits && eight < SIZES.far.plate, `the number on a plate is ${eight} m high`)
                check(Math.min(...lined) > eight * 1.15, `no line under the 6 or the 9: ${lined} m`)
                // the numbers of a house read as walked: from the side of its door, and from high up as on a map
                for (const [at, next] of platesOf(all, town, true).map((plate, index, plates) => [plate, plates[index + 1]]))
                    if (next?.house === at.house)
                        check(next.at[0] - at.at[0] + next.at[1] - at.at[1] > SIZES.far.plate, `from high up ${next.number} comes before ${at.number} at ${at.house}`) // prettier-ignore
                const grid = walkGrid(town),
                    plates = platesOf(all, town),
                    stops = all.reduce((sum, path) => sum + path.stops.length, 0)
                check(plates.length === stops, `${plates.length} plates for ${stops} stops`)
                plates.forEach(({house, number, at}, index) => {
                    check(grid.isFree(...grid.cellOf(at)), `the plate ${number} at ${house} lies where nobody can stand`)
                    const next = plates[index + 1]
                    if (next?.house === house)
                        check(next.number > number && Math.hypot(next.at[0] - at[0], next.at[1] - at[1]) > SIZES.near.plate * 1.1, `the plates ${number} and ${next.number} at ${house}`) // prettier-ignore
                })
            })
        }
    }
)
