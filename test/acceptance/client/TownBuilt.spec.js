// The whole town without a server. As World draws it (js/town-stage.mjs), from the layout with every door open: built whole without a fault,
// within the calls and the triangles of a view (plan/impl-initial.md 6.2), and true to what it is told of doors, baskets, the camera
// and the level. Every building and thing it is made of is sound, of which client/VillageBuilders.spec has one of each kind. And one can walk to
// every door, where client/VillageWalk.spec goes to eight. How it looks is TownPictures'.
//   target/debug/moqui test-client mr-three --acceptance --offline --spec TownBuilt
spec({
    server: false,
    timeout: 60,
    setupSpec() {
        page = browser.newPage({viewport: {width: 320, height: 180}})
        page.setContent(
            `<!doctype html><html><head><script type="importmap">{"imports": {"/threestatic/": "${AT}"}}</script></head><body></body></html>`
        )
        page.evaluate(async at => {
            // three.js counts the calls and the triangles, and nobody looks at a pixel: nothing is painted, which in software takes long
            for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"])
                WebGL2RenderingContext.prototype[name] = () => {}
            // the engine asks for its library at the address of a server
            const ask = window.fetch
            window.fetch = (what, options) =>
                ask(String(what.url || what).replace(location.origin, "").replace(/^\/threestatic\//, at), options) // prettier-ignore
            const js = at + "js/"
            const [{THREE}, material, {readLayout}, {START, cameraOf, crosses}, {TownStage}] = await Promise.all(
                ["kit", "material", "pure/layout", "pure/camera", "town-stage"].map(name => import(`${js}${name}.mjs`))
            )
            const roles = await material.paletteRoles()
            const layout = await (await fetch("/files/component/mr-three/mod/millrace/world/exterior.json")).json()
            Object.assign(window, {THREE, material, readLayout, START, cameraOf, crosses, TownStage, roles, layout})
        }, AT)
    }
})
const AT = "/files/component/mr-three/screen/threestatic/"
/** A page of its own with one of the scripts that a regression spec shares, once it is `ready`. */
function pageWith(script, ready) {
    const page = browser.newPage()
    page.setContent("<!doctype html><html><body></body></html>")
    page.addScript("/files/component/mr-three/test/client/" + script)
    page.evaluate(ready)
    return page
}
/** The triangles of the largest body of the people kit, which is seen and throws a shadow. It is not loaded here. */
const PERSON = 2 * 4133
let page

feature("the whole town stands within the calls and triangles of a view, and follows doors, baskets, the camera and the level", {
    when() {
        return page.evaluate(async () => {
            const renderer = new THREE.WebGLRenderer({canvas: document.createElement("canvas")})
            renderer.setSize(320, 180, false)
            renderer.shadowMap.enabled = true
            const scene = new THREE.Scene(),
                texture = material.paletteTexture(roles),
                sun = new THREE.DirectionalLight("#FFFFFF", 2)
            Object.assign(sun.shadow.camera, {left: -48, right: 48, top: 48, bottom: -48, near: 10, far: 230})
            sun.castShadow = true
            const world = {
                scene,
                sun,
                texture,
                hemisphere: new THREE.HemisphereLight("#FFFFFF", "#888888", 1),
                material: new THREE.MeshLambertMaterial({map: texture}),
                camera: new THREE.PerspectiveCamera(50, 16 / 9, 0.5, 700),
                wake() {}
            }
            scene.add(world.hemisphere, sun, sun.target)
            const see = (x, z, distance, yaw = 0) => {
                const {position, look} = cameraOf({target: [x, 0, z], distance, yaw})
                world.camera.position.set(...position)
                world.camera.lookAt(...look)
                sun.position.set(x - 60, 62, z + 70)
                sun.target.position.set(x, 0, z)
                stage.update(0, {still: true})
                renderer.render(scene, world.camera)
                const {calls, triangles} = renderer.info.render
                return {calls, triangles}
            }

            const faults = [],
                town = readLayout(layout),
                viewOf = doors => ({houses: town.houses.map(({id, app}) => ({id, door: doors[id] || (app ? "open" : "none")}))})
            const stage = await TownStage.make(world, {
                view: viewOf({}),
                town,
                report: (id, err) => faults.push(`${id}: ${err.message}`)
            })
            scene.add(stage.group)
            stage.setDark(false)
            await stage.stages.full
            const bare = see(0, 42, 12, START.yaw)
            // all that can stand in the street does, as much as there can be: on every view, and before every landmark
            const heaps = {state: "ok", value: 99, late: 30},
                all = {
                    handoffs: town.objects.filter(({kind}) => kind === "handcart").map(({id}) => ({cart: id, ...heaps})),
                    jobs: {slips: Array(8).fill({late: true}), more: 5},
                    day: {holiday: {title: "Fair"}, events: []},
                    terrace: {organization: {name: "Mill"}, month: heaps, checks: heaps},
                    signs: town.objects.filter(({kind}) => kind === "sign").map(({id}) => ({place: id, value: -88888.8}))
                }
            stage.setStreet(all)
            const views = {gate: see(0, 42, 12, START.yaw)}
            // what is seen of the bird and the table over the caps of the gate's towers can be clicked, and nobody walks through a tower
            const towers = stage.houses.find(({id}) => id === "gatehouse").blocks
            const hidden = ["swallow", "map-table"].flatMap(kind => {
                const [x, z] = town.objects.find(object => object.kind === kind).at
                return [0, START.yaw].filter(yaw => {
                    const {position} = cameraOf({target: [0, 0, 42], distance: 12, yaw})
                    return towers.some(tower => crosses(position, [x, 1.2, z], tower))
                })
            })
            const gate = {
                towers: towers.length,
                inTheWay: towers.filter(({min, max}) => min[0] < 1 && max[0] > -1).length,
                hidden
            }
            // who arrives at the gate, in the view village.mjs opens with, sees by what they will find their way: how many of nine points
            // on the clock, on the coin over its house and on the wheel nothing hides
            const [arrival] = town.anchors,
                eye = new THREE.Vector3(
                    ...cameraOf({target: [arrival.at[0], 0, arrival.at[1]], distance: 12, yaw: START.yaw}).position
                ),
                ray = new THREE.Raycaster()
            // a ray that passes by the box of a mesh is asked for none of its triangles
            stage.group.traverse(({geometry}) => geometry && geometry.computeBoundingBox())
            const seenOf = ({x, y, z}, reach) => {
                let seen = 0
                for (const across of [-reach, 0, reach])
                    for (const up of [-reach, 0, reach]) {
                        const way = new THREE.Vector3(x + across, y + up, z).sub(eye)
                        // to a little before it, so that it does not hide itself
                        ray.far = way.length() - 3
                        ray.set(eye, way.normalize())
                        if (!ray.intersectObject(stage.group, true).length) seen++
                    }
                return seen
            }
            stage.group.updateMatrixWorld(true)
            const [clock, wheelAt] = [["clockhouse", "hands"], ["wheelmill", "wheel"]].map(([id, part]) => stage.built.get(id).moving.get(part)), // prettier-ignore
                bank = town.houseOf("counting"),
                {top} = stage.houses.find(({id}) => id === "counting")
            const landmarks = [
                seenOf(clock.pivot.localToWorld(new THREE.Vector3(...clock.faces[0].at)), 0.6),
                seenOf(new THREE.Vector3(bank.at[0], top - 0.6, bank.at[1] + bank.size[0] / 5), 0.4),
                seenOf(wheelAt.pivot.localToWorld(new THREE.Vector3()), 1.7)
            ]
            // and on a phone the clock's face is within the window, which world.mjs has see 38 degrees across, and over the name of its house
            const phone = new THREE.PerspectiveCamera(68.4, 375 / 740, 0.5, 700),
                upright = cameraOf({target: [arrival.at[0], 0, arrival.at[1]], distance: START.distance, yaw: START.upright}),
                face = clock.pivot.localToWorld(new THREE.Vector3(...clock.faces[0].at))
            phone.position.set(...upright.position)
            phone.lookAt(...upright.look)
            phone.updateMatrixWorld()
            const {x, y} = face.clone().project(phone)
            landmarks.push(Math.abs(x) < 0.9 && Math.abs(y) < 0.9, stage.houses.find(({id}) => id === "clockhouse").nameAt[1] < face.y - 1.2) // prettier-ignore
            const targets = new Set(stage.targets.map(({id}) => id))
            const nameless = stage.houses
                .filter(({id, top, nameAt}) => !targets.has(id) || !(nameAt[1] > 1) || !(top > 1))
                .map(({id}) => id)

            // the flags lie in one plane, so no point has two of them: looked at every 30 cm
            const {geometry} = stage.ways,
                [position, index] = [geometry.attributes.position.array, geometry.index.array]
            const paving = {points: new Set(), twice: 0, squares: 0}
            for (let at = 0; at < index.length; at += 3) {
                const [a, b, c] = [0, 1, 2].map(corner => position.subarray(index[at + corner] * 3, index[at + corner] * 3 + 3))
                // the ground of the squares, laid under their flags
                if (Math.abs(a[1] + 0.014) < 1e-4)
                    paving.squares += Math.abs((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2])) / 2
                if (a[1] || b[1] || c[1]) continue
                const [low, high] = [Math.min, Math.max].map(pick => [0, 2].map(axis => pick(a[axis], b[axis], c[axis]) / 0.3))
                const isLeft = (p, q, x, z) => (q[0] - p[0]) * (z - p[2]) < (q[2] - p[2]) * (x - p[0])
                for (let i = Math.ceil(low[0]); i < high[0]; i++)
                    for (let k = Math.ceil(low[1]); k < high[1]; k++) {
                        const [x, z] = [i * 0.3, k * 0.3]
                        if (!isLeft(a, b, x, z) || !isLeft(b, c, x, z) || !isLeft(c, a, x, z)) continue
                        paving.points.has(i * 10000 + k) ? paving.twice++ : paving.points.add(i * 10000 + k)
                    }
            }

            // what moves, and a world that is still
            const wheel = stage.built.get("wheelmill").moving.get("wheel").pivot.rotation
            const moves = [stage.update(1, {still: false}), wheel.x !== 0]
            const at = wheel.x
            const holds = [stage.update(1, {still: true}), stage.update(1, {lively: 0}), wheel.x === at]
            // half as lively it goes half as far; and by itself it looks different with the next minute
            stage.update(1, {lively: 0.5})
            moves.push(Math.abs((wheel.x - at) / at - 0.5) < 1e-6, stage.due() > 0 && stage.due() < 60100)

            // a house, a thing and a tree in the way of the view, and out of it again; a tree is taken out of its many for it
            const [wall] = stage.built.get("counting").meshes,
                [tree] = stage.beside,
                [many] = stage.trees,
                inTheWay = ["counting", "fountain", `tree ${tree.at.map(value => value.toFixed(1)).join(" ")}`]
            const meshes = () => [
                wall,
                stage.apart.get("fountain").group.children[0],
                stage.lone.get(inTheWay[2])?.group.children[0]
            ]
            stage.fade(inTheWay)
            stage.update(0.01, {still: true})
            const faded = [meshes().every(({material}) => material.transparent && material.opacity < 0.3), many.instanceMatrix.array[0] === 0] // prettier-ignore
            stage.fade([])
            stage.update(0.01, {still: true})
            const whole = meshes()
            faded.push(
                whole.slice(0, 2).every(({material, children}) => material === world.material && !children.length),
                !whole[2] && many.instanceMatrix.array[0] !== 0
            )

            // baskets, by house, and what the barn's hoist carries
            const parcels = value => ({parcels: [{state: "ok", value}]})
            stage.setBaskets({counting: {state: "failed", parcels: []}})
            const waits = [!!stage.baskets]
            stage.setBaskets({bargain: parcels(0)})
            waits.push(!stage.baskets, !!stage.built.get("barn").moving.get("sling").load)
            // nothing of the street stays of what is no longer there
            stage.setStreet({handoffs: [{cart: "cart-landing", state: "zero", value: 0}]})
            waits.push(!stage.standing, !stage.built.get("barn").moving.get("sling").load)
            stage.setStreet(all)

            // the view that takes the most: over the town from the river in the evening, with something at every door
            stage.setBaskets(Object.fromEntries(town.houses.map(({id}) => [id, {parcels: [9, 9, 9].map(value => ({state: "ok", value}))}]))) // prettier-ignore
            stage.setDark(true)
            views.most = see(28, -10, 50, 0.7)
            stage.setDark(false)

            // the doors of another person: one closed, one that is not there for them
            stage.setBaskets({bargain: parcels(3)})
            const [before, front] = ["postloft", "bargain"].map(id => stage.built.get(id).meshes[0])
            const wide = front.geometry.index.count
            stage.setView(viewOf({bargain: "shuttered", scales: "garden"}))
            const [closed, garden] = ["bargain", "scales"].map(id => stage.houses.find(house => house.id === id))
            const doors = {
                kept: stage.built.get("postloft").meshes[0] === before,
                closed: [
                    closed.blocks.length,
                    stage.built.get("bargain").meshes[0].geometry.index.count !== wide,
                    !!stage.baskets
                ],
                garden: [garden.garden, garden.blocks.length, stage.targets.some(({id}) => id === "scales")]
            }

            stage.setDark(true)
            const evening = [stage.pools.visible, world.material.emissiveIntensity > 0]
            const tufts = ["high", "medium"].map(level => (stage.setLevel(level), stage.tufts.visible))
            stage.setLevel("low")
            stage.setStreet(null)
            const low = see(0, 42, 12).triangles
            scene.remove(stage.group)
            stage.dispose()
            return {
                faults,
                views,
                nameless,
                moves,
                holds,
                faded,
                waits,
                doors,
                evening,
                gate,
                landmarks,
                tufts,
                paving: [paving.points.size > 5000, paving.twice],
                // the ground of a square is all of its area, a little larger, and nothing beside it
                squares: paving.squares / town.squares.reduce((sum, {area}) => sum + Math.abs(area.reduce((all, [x, z], at) => { const [nx, nz] = area[(at + 1) % area.length]; return all + x * nz - nx * z }, 0)) / 2, 0), // prettier-ignore
                lower: low / bare.triangles,
                left: renderer.info.memory.geometries
            }
        })
    },
    then({
        faults,
        views,
        nameless,
        moves,
        holds,
        faded,
        waits,
        doors,
        evening,
        gate,
        landmarks,
        tufts,
        paving,
        squares,
        lower,
        left
    }) {
        assert.deepEqual(faults, [])
        for (const [view, {calls, triangles}] of Object.entries(views))
            assert.ok(
                calls <= 150 && triangles > 100000 && triangles <= 300000 - PERSON,
                `${view}: ${calls} calls, ${triangles} triangles`
            )
        assert.deepEqual(nameless, [])
        assert.deepEqual(moves, [true, true, true, true])
        assert.deepEqual(holds, [false, false, true])
        assert.deepEqual(faded, [true, true, true, true])
        assert.deepEqual(waits, [true, true, true, true, true])
        assert.deepEqual(doors, {kept: true, closed: [1, true, false], garden: [true, 0, false]})
        assert.deepEqual(gate, {towers: 4, inTheWay: 0, hidden: []})
        const [clock, coin, wheel, onPhone, isClear] = landmarks
        assert.ok(
            clock === 9 && coin === 9 && wheel >= 3,
            `seen from the gate, of nine points each: clock ${clock}, coin ${coin}, wheel ${wheel}`
        )
        assert.deepEqual([onPhone, isClear], [true, true])
        assert.deepEqual(tufts, [true, false])
        assert.deepEqual(paving, [true, 0])
        assert.ok(Math.abs(squares / 1.02 ** 2 - 1) < 0.01, `the ground of the squares is ${squares} of them`)
        assert.deepEqual(evening, [true, true])
        assert.ok(lower < 0.82, `low draws ${lower} of what high does`)
        left == 0
    }
})

// ----- What it is built of -----

let built
function holds(body) {
    const faults = built.evaluate(`(async () => {
        await (${body})(village)
        return village.faults.splice(0)
    })()`)
    assert.ok(!faults.length, faults.slice(0, 20).join("\n"))
}

feature(
    "every building of the town with what its trade sets on it, every tree and every thing of the streets is sound and looks outward",
    {
        expect() {
            built = pageWith("BuildersPage.js", () => openVillage())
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

// ----- The way to every door -----

feature("on a round of all doors nobody is in a wall, and the camera is in none, hides nobody and never jumps", {
    when() {
        return pageWith("WalkPage.js", () => openWalk()).evaluate(() => roundOf())
    },
    then({faults, speed}) {
        assert.deepEqual(faults, [])
        speed < 45
    }
})
