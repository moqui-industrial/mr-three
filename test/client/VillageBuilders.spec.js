// The scenery built in code (screen/threestatic/js/pure): sound triangles, faces that look outward, the sizes a layout counts
// on, and the limits of impl-initial 6.2, for one of each kind. Every building and thing of the town as its layout has them is
// acceptance/client/TownBuilt.spec's. No server. One page holds the builders and the checks as `village`; a feature's body runs there and names what breaks a rule.
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage()
        page.setContent("<!doctype html><html><body></body></html>")
        page.addScript("/files/component/mr-three/test/client/BuildersPage.js")
        page.evaluate(() => openVillage())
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
