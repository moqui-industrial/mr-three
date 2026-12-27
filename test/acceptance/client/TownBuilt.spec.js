// The town as World draws it (js/town-stage.mjs), from the layout with every door open: built whole without a fault, within the
// calls and the triangles of a view (plan/impl-initial.md 6.2), and true to what it is told of doors, baskets, the camera and
// the level. How it looks is TownPictures'; what it is built from is client/VillageBuilders.spec's. No server:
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
