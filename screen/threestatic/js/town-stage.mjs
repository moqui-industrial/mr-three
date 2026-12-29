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
// The town as a space's stage: its buildings, a mesh each so that one can fade, the ground, the streets' things in a few meshes, the
// trees in instances, what moves, and a sky and a light of its own. It knows no person; who walks here is added to the scene by
// whoever walks them. What it draws comes from js/pure as arrays.
import {THREE} from "./kit.mjs"
import {LoneTrees} from "./lone-trees.mjs"
import {geometryOf, glowTexture} from "./material.mjs"
import {landOf, placeTufts, surfaceOf, waters} from "./pure/ground.mjs"
import {TALL, WIDER} from "./pure/blocks.mjs"
import {distanceTo} from "./pure/layout.mjs"
import {handsAt} from "./pure/landmarks.mjs"
import {markOf} from "./pure/map.mjs"
import {joined, meshOf} from "./pure/mesh.mjs"
import {placeTrees, treesAround} from "./pure/planting.mjs"
import {buildRibbon} from "./pure/ribbon.mjs"
import {
    buildBaskets,
    boxPlaced,
    buildBuilding,
    buildStanding,
    greatTree,
    lightsOf,
    mergeStreets,
    streetParts
} from "./pure/scenery.mjs"
import {drawWaiting, loadOf} from "./pure/street-states.mjs"
import {MILLRACE} from "./pure/theme-millrace.mjs"
import {buildPools, placeCottages} from "./pure/sky.mjs"

const ADDITIVE = 2
/** The handcart whose reading the barn's hoist carries too. */
const LANDING = "cart-landing"
/** How much of a faded house is left to see. */
const GHOST = 0.16
/** Radians and metres a second. */
const SPEED = {wheel: -0.42, governor: 1.1, clouds: 0.0022, glints: 0.55}

const box3 = ({min, max}) => new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max))
const say = (id, err) => console.error(`Village: ${id} was not built`, err)

/** Lets the page work between two steps of a long build. */
const breathe = () =>
    new Promise(done => {
        const {port1, port2} = new MessageChannel()
        port1.onmessage = done
        port2.postMessage(0)
    })

export class TownStage {
    /**
     * view: Town.view's answer; town: readLayout(view.layout); level: high, medium or low; theme: who builds what
     * (pure/theme.mjs); report(id, err): what was not built. The town
     * stands plain when this returns; `stages.full` is a promise of the rest, which is built a little at a time after it.
     */
    static make(world, {view, town, level = "high", theme = MILLRACE, report = say}) {
        const stage = new TownStage(world, {view, town, level, theme, report})
        stage.plain()
        stage.stages = {plain: Promise.resolve(stage), full: stage.finish()}
        return stage
    }
    constructor(world, {view, town, level, theme, report}) {
        Object.assign(this, {world, town, level, theme, report})
        this.group = new THREE.Group()
        this.doors = new Map(view.houses.map(({id, door}) => [id, door]))
        this.built = new Map() // by house: {group, meshes, moving}
        this.raised = new Map() // by house: the state of the door it was built with
        this.owned = new Set() // what is to be given back: geometries, materials, textures
        this.fades = new Map() // by house, tree or thing: how much of it is seen
        this.lone = new LoneTrees()
        this.apart = new Map() // by thing: {group}, of the streets' things that are high enough to hide a person
        this.outlines = new Map() // by house: its plain arrays, whose shadow is the whole house's
        this.loaded = "plain"
        this.time = 0
        this.isHigh = false // whether the camera is far above the town
        this.dark = !!world.dark
        this.street = null // what stands in the street and is the person's own to read
        this.glow = this.own(glowTexture())
        world.material.emissiveMap = this.glow
        world.material.emissive = new THREE.Color("#FFFFFF")
        world.material.emissiveIntensity = 0
        world.material.needsUpdate = true
        this.unlit = this.own(new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false, fog: false}))
        this.unlit.side = THREE.DoubleSide
        this.pooled = this.own(
            new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false, fog: false})
        )
        this.pooled.blending = ADDITIVE
        // the paths of the business lie on the stones: drawn after them and a little nearer than they are, however far away, and under all
        // that stands on them. By day the shadows fall on them; in the evening they are as bright as they are to be read
        const inlaid = {vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -12} // prettier-ignore
        this.inlay = {
            day: this.own(new THREE.MeshLambertMaterial(inlaid)),
            dark: this.own(new THREE.MeshBasicMaterial({...inlaid, color: "#C9C9D6"}))
        }
        this.meadow = this.own(world.material.clone())
        this.meadow.color.setRGB(1.14, 1.13, 0.84)
        this.hollow = this.own(new THREE.MeshBasicMaterial({colorWrite: false, transparent: true}))
    }
    own(thing) {
        this.owned.add(thing)
        return thing
    }
    free(...things) {
        for (const thing of things) if (thing && this.owned.delete(thing)) thing.dispose()
    }
    add(arrays, {casts = true, takes = true, to = this.group, material = this.world.material, name = ""} = {}) {
        const mesh = new THREE.Mesh(this.own(geometryOf(arrays)), material)
        mesh.castShadow = casts
        mesh.receiveShadow = takes
        mesh.name = name
        to.add(mesh)
        return mesh
    }
    /** A mesh of `arrays` whose shadow is thrown by `caster` and by those of its own triangles from `from` on: the fine work of a house and
     *  the leaves of a tree would cost as much again in the shadows, where nobody sees them. */
    static shaded(arrays, caster, from = arrays.triangles) {
        return {arrays: caster ? joined(arrays, caster) : arrays, seen: [0, arrays.triangles * 3], cast: [from * 3, Infinity]}
    }
    cast(mesh, {seen, cast}) {
        const {geometry} = mesh
        geometry.setDrawRange(...seen)
        mesh.onBeforeShadow = () => geometry.setDrawRange(...cast)
        mesh.onAfterShadow = () => geometry.setDrawRange(...seen)
        return mesh
    }
    drop(mesh) {
        if (!mesh) return
        if (mesh.parent) mesh.parent.remove(mesh)
        this.free(mesh.geometry)
    }

    // ---- building ----

    /** Something of the ground by who has it in the theme. */
    ground(name, ...args) {
        return this.theme.build("ground", [name], ...args)
    }
    /** What is there at once: land, water, ways, sky, and each building without its ornament. */
    plain() {
        const {town} = this
        this.height = landOf(town)
        this.sky = new THREE.Group()
        this.sky.renderOrder = -10
        this.group.add(this.sky)
        this.add(this.ground("land", town), {casts: false, material: this.meadow, name: "land"})
        const {water, banks, verges} = this.ground("water", town)
        this.add(verges, {casts: false, material: this.meadow, name: "verges"})
        this.add(water, {casts: false, name: "water"})
        this.add(banks, {casts: false, name: "banks"})
        this.pave(true)
        this.add(this.ground("ridges", town), {casts: false, name: "ridge"})
        for (const house of town.houses) this.raise(house, true)
        this.describe()
    }
    /** The rest, a step at a time: each step leaves the town whole. */
    async finish() {
        const {town} = this
        const steps = [
            () => this.plant(),
            () => this.pave(),
            ...town.houses.map(house => () => this.raise(house)),
            () => this.furnish(),
            () => this.scatter(),
            () => this.glints(),
            () => this.lamps()
        ]
        // as long at a time as the page then takes for its own, so that a slow one is not waited for at every step
        let slice = 10
        const rest = async () => {
            const from = performance.now()
            await breathe()
            begun = performance.now()
            slice = Math.max(10, Math.min(150, begun - from))
        }
        let begun = 0
        await rest()
        for (const step of steps) {
            if (this.closed) return this
            try {
                step()
            } catch (err) {
                this.report("a part of the town", err)
            }
            if (performance.now() - begun > slice) await rest()
        }
        this.loaded = "full"
        this.showLevel()
        // a view may have come while it was built
        if (town.houses.some(({id}) => this.doors.get(id) !== this.raised.get(id))) this.refresh()
        this.describe()
        this.showBaskets()
        this.showStreet()
        this.world.wake()
        return this
    }
    /** Builds a house in place of the one that stands there. One that cannot be put up as it is built stands plain, as it does without a look: the town
     *  has a building at each of its doors. */
    raise(house, plain = false) {
        try {
            this.put(house, plain, this.theme)
        } catch (err) {
            this.report(house.id, err)
            this.put(house, true, MILLRACE)
        }
    }
    /** A garden is nothing here. */
    put(house, plain, theme) {
        const {id, at, turn} = house,
            old = this.built.get(id),
            door = this.doors.get(id)
        let made = null
        this.raised.set(id, door)
        if (door !== "garden") {
            const {mesh, moving, top, nameHigh, casts, blocks, reach} = buildBuilding(house, {
                    door,
                    ...{plain, theme},
                    report: this.report
                }),
                group = new THREE.Group()
            group.position.set(at[0], 0, at[1])
            group.rotation.y = turn
            made = {group, top, nameHigh, blocks, reach, meshes: [], moving: new Map()}
            if (plain) {
                this.outlines.set(id, mesh)
                made.meshes.push(this.add(mesh, {to: group, name: id}))
            } else {
                const shaded = TownStage.shaded(mesh, this.outlineOf(house), casts)
                made.meshes.push(this.cast(this.add(shaded.arrays, {to: group, name: id}), shaded))
            }
            for (const part of moving) this.move(made, part)
            this.group.add(group)
            this.built.set(id, made)
        } else this.built.delete(id)
        if (old) this.clear(old)
        this.fades.delete(id)
    }
    outlineOf(house) {
        if (!this.outlines.has(house.id))
            this.outlines.set(house.id, buildBuilding(house, {plain: true, theme: this.theme, report: this.report}).mesh)
        return this.outlines.get(house.id)
    }
    clear({group, meshes, moving, ghosts = []}) {
        this.group.remove(group)
        meshes.forEach(mesh => this.free(mesh.geometry))
        for (const {load, extra = []} of moving.values()) for (const mesh of [load, ...extra]) if (mesh) this.free(mesh.geometry)
        ghosts.forEach(ghost => ghost.parent && ghost.parent.remove(ghost))
    }
    /** A part that moves hangs or turns on a point of its own. */
    move(made, {name, mesh, rope, at, drop, hands, faces, turns}) {
        const pivot = new THREE.Group()
        pivot.position.set(...at)
        made.group.add(pivot)
        const part = {pivot, turns}
        if (name === "sling") {
            const line = this.add(rope, {to: pivot, name: "rope"})
            line.scale.y = drop
            const pan = this.add(mesh, {to: pivot, name})
            pan.position.y = -drop
            made.meshes.push(line, pan)
            Object.assign(part, {pan, foot: mesh.bounds.min[1] + 0.12})
        } else if (hands) Object.assign(part, {hands, faces, minute: -1, extra: []})
        else made.meshes.push(this.add(mesh, {to: pivot, name}))
        // the hands and the sling are the engine's to move: another part of that name, or a second one, has one that nobody asks for
        let key = name === "hands" && !hands ? "hands'" : name
        while (made.moving.has(key)) key += "'"
        made.moving.set(key, part)
    }
    plant() {
        const {town} = this,
            {min, max} = town.extent
        const near = placeTrees(town),
            far = treesAround(town, {min: [min[0] - 85, min[1] - 40], max: [max[0] + 85, max[1] + 50]}, {count: 200}).map(
                tree => ({...tree, y: this.height(...tree.at)})
            )
        this.woods = far
        const isDeep = ({at}) => town.streets.every(({line, width}) => distanceTo(at, line) > width / 2 + 13)
        this.beside = near.filter(tree => !isDeep(tree))
        this.trees = [1, 2, 3].map(seed => {
            const places = this.beside.filter((_, at) => at % 3 === seed - 1)
            return this.grow({seed}, places)
        })
        this.simple = this.grow({seed: 4, far: "woods"}, this.beside)
        this.simple.visible = false
        // a tree that nobody walks by is always a simple one
        this.grow({seed: 4, far: "woods"}, near.filter(isDeep))
        const great = greatTree(town, this.theme)
        if (great) this.lone.add(this.instances(great.mesh, great.places, {name: "great tree", tinted: true}), great.places)
        this.farTrees = [2, 5].map((seed, kind) => {
            const places = far.filter((_, at) => at % 2 === kind),
                looks = {casts: false, takes: false, tinted: true, name: "far trees"}
            return this.lone.add(this.instances(this.ground("tree", {seed, far: true}), places, looks), places)
        })
        this.cottages = this.instances(this.ground("cottage"), placeCottages(this.town, this.height), {
            casts: false,
            takes: false,
            name: "far roofs"
        })
    }
    /** Trees of a kind; what throws their shadow, which nobody sees, is simpler still. */
    grow(spec, places) {
        const shaded = TownStage.shaded(this.ground("tree", spec), this.ground("tree", {seed: 1, shade: true}))
        return this.lone.add(this.cast(this.instances(shaded.arrays, places, {name: "trees", tinted: true}), shaded), places)
    }
    instances(arrays, places, {casts = true, takes = true, material = this.world.material, name = "", tinted = false} = {}) {
        const mesh = this.own(new THREE.InstancedMesh(this.own(geometryOf(arrays)), material, places.length)),
            matrix = new THREE.Matrix4(),
            turn = new THREE.Quaternion(),
            up = new THREE.Vector3(0, 1, 0)
        places.forEach(
            ({at: [x, z], y = 0, turn: angle = 0, size = 1}, at) =>
            mesh.setMatrixAt(at, matrix.compose(new THREE.Vector3(x, y, z), turn.setFromAxisAngle(up, angle), new THREE.Vector3(size, size, size))) // prettier-ignore
        )
        // leaves are of a brighter green than the palette's, each tree's a little different
        if (tinted) places.forEach(({at: [x, z]}, at) => mesh.setColorAt(at, this.tint(x, z)))
        mesh.castShadow = casts
        mesh.receiveShadow = takes
        mesh.name = name
        this.group.add(mesh)
        return mesh
    }
    tint(x, z) {
        const part = Math.abs(Math.sin(x * 12.99 + z * 78.23) * 437.58) % 1
        return new THREE.Color().setRGB(1.12 + part * 0.3, 1.2 + ((part * 7) % 1) * 0.14, 0.86 - part * 0.12)
    }
    /** Streets, squares and the paths to the doors. */
    pave(plain = false) {
        const ways = this.add(this.ground("ways", this.town, {plain, doors: this.doors}), {casts: false, name: "ways"})
        this.drop(this.ways)
        this.ways = ways
    }
    /** The things of the streets, the gardens and the works wall. What can fade is a mesh of its own. */
    furnish() {
        ;(this.things || []).forEach(mesh => this.drop(mesh))
        for (const [id, {group}] of this.apart) {
            this.group.remove(group)
            this.fades.delete(id)
        }
        // what a builder says itself of what of its thing can be clicked and what the camera keeps out of (blocks.mjs has the rest)
        this.ownBoxes = new Map()
        const parts = streetParts(this.town, this.doors, this.theme, (id, boxes) => this.ownBoxes.set(id, boxes)),
            isApart = ({kind}) => kind === "wall" || kind === "fountain"
        const add = (some, to = this.group) =>
            mergeStreets(some, this.report).map(({mesh, caster, casts}) => {
                const shaded = TownStage.shaded(mesh, caster, casts)
                return this.cast(this.add(shaded.arrays, {to, name: "things"}), shaded)
            })
        this.things = add(parts.filter(part => !isApart(part)))
        this.apart = new Map(parts.filter(isApart).map(part => [part.id, {part, group: new THREE.Group()}]))
        for (const {part, group} of this.apart.values()) {
            this.group.add(group)
            this.things.push(...add([part], group))
        }
    }
    scatter() {
        this.tufts = this.instances(this.ground("tuft"), placeTufts(this.town), {casts: false, name: "tufts"})
    }
    /** Pale streaks that drift with the water. */
    glints() {
        const {min, max} = this.town.extent
        const inside = ([x, z]) => x > min[0] - 40 && x < max[0] + 40 && z > min[1] - 40 && z < max[1] + 60
        this.flows = []
        for (const {id, points, width} of waters(this.town)) {
            const line = points.filter(inside),
                count = Math.round(line.length * width * 0.2)
            for (let at = 0; at < count; at++) {
                const part = ((at * 0.618) % 1) * (line.length - 1.01)
                this.flows.push({
                    id,
                    line,
                    at: part,
                    side: (((at * 0.414) % 1) - 0.5) * (width - 0.9),
                    size: 0.6 + ((at * 0.732) % 1)
                })
            }
        }
        const streak = {
            positions: new Float32Array([0, 0, -0.75, -0.09, 0, 0, 0, 0, 0.75, 0.09, 0, 0]),
            colors: new Float32Array(Array.from({length: 4}, (_, at) => [0.9, 0.97, 0.95, at % 2 ? 0.34 : 0.5]).flat()),
            indices: new Uint32Array([0, 1, 2, 0, 2, 3])
        }
        const material = this.own(new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false}))
        this.streaks = this.instances(streak, this.flows.map(() => ({at: [0, 0]})), {casts: false, takes: false, material, name: "glints"}) // prettier-ignore
        this.streaks.frustumCulled = false
        this.flow(0)
    }
    /** Pools of light, seen in the evening alone. */
    lamps() {
        this.drop(this.pools)
        this.pools = this.add(buildPools(lightsOf(this.town, this.doors)), {
            casts: false,
            takes: false,
            material: this.pooled,
            name: "light"
        })
        this.pools.visible = this.dark
    }

    /** What the camera, a pointer and the names are told of each building. */
    describe() {
        const {town} = this
        this.houses = town.houses.map(house => {
            const {id, number, at, box, doorAt, step, out} = house,
                made = this.built.get(id),
                top = made ? made.top : 0.9
            const solid = {min: [box.min[0], 0, box.min[1]], max: [box.max[0], top, box.max[1]]}
            // a garden stands in nobody's way
            const blocks = !made ? [] : made.blocks ? made.blocks.map(block => boxPlaced(house, block)) : [solid]
            return {
                id,
                number,
                garden: !made,
                box: solid,
                blocks,
                doorAt,
                step,
                out,
                top,
                nameAt: [at[0], made ? made.nameHigh : top + 0.7, at[1]]
            }
        })
        this.targets = this.houses
            .filter(({garden}) => !garden)
            .flatMap(({id, box}) => {
                const house = town.houseOf(id),
                    reach = (this.built.get(id).reach || []).map(one => boxPlaced(house, one))
                return [box, ...reach].map(one => ({kind: "house", id, box: box3(one)}))
            })
        for (const {
            id,
            kind,
            at: [x, z],
            size: [w, d],
            y = 0
        } of town.objects || []) {
            // prettier-ignore
            const more = (WIDER[kind] || 0) / 2
            const own = this.ownBoxes?.get(id)?.reach
            if (own) this.targets.push(...own.map(one => ({kind: "thing", id, box: box3(one)})))
            else if (TALL[kind]) this.targets.push({kind: "thing", id, box: box3({min: [x - w / 2 - more, y, z - d / 2], max: [x + w / 2 + more, y + TALL[kind], z + d / 2]})}) // prettier-ignore
        }
    }

    // ---- what changes ----

    /** The doors as another view has them: a house whose door changed is built again, and so is what depends on it. */
    setView(view) {
        this.doors = new Map(view.houses.map(({id, door}) => [id, door]))
        if (this.loaded === "full" && this.town.houses.some(({id}) => this.doors.get(id) !== this.raised.get(id))) this.refresh()
    }
    refresh() {
        for (const house of this.town.houses) if (this.doors.get(house.id) !== this.raised.get(house.id)) this.raise(house)
        this.furnish()
        this.pave()
        this.lamps()
        this.describe()
        this.showBaskets()
        this.showStreet()
        this.world.wake()
    }
    /** What waits at each door: get#Baskets' answer by house, as a Map or an object. */
    setBaskets(byHouse) {
        const entries = byHouse instanceof Map ? [...byHouse] : Object.entries(byHouse || {})
        this.marks = new Map(entries.map(([id, basket]) => [id, markOf(basket)]))
        if (this.loaded === "full") this.showBaskets()
    }
    showBaskets() {
        const marks = new Map([...(this.marks || [])].filter(([id]) => this.doors.get(id) === "open"))
        const mesh = buildBaskets(this.town, marks, this.theme)
        this.drop(this.baskets)
        this.baskets = mesh && this.add(mesh, {name: "baskets"})
        this.world.wake()
    }
    /** The paths of the business that are on, as `laid` of pure/paths.mjs has them; null or none for no path. */
    setPaths(laid) {
        this.paths = laid
        this.showPaths()
    }
    showPaths() {
        const arrays = buildRibbon(this.paths, this.town, {dark: this.dark, far: this.isHigh})
        this.drop(this.ribbon)
        this.ribbon = arrays && this.add(arrays, {casts: false, material: this.inlay[this.dark ? "dark" : "day"], name: "paths"})
        // before the light of the lamps, the glints and the houses that fade
        if (this.ribbon) this.ribbon.renderOrder = -1
        this.world.wake()
    }
    /** What stands in the street, as get#StreetState says it: on the handcarts, the boards, the signs and the ridge, and on the barn's sling. */
    setStreet(street) {
        this.street = street
        if (this.loaded === "full") this.showStreet()
    }
    showStreet() {
        const {street} = this,
            built = buildStanding(this.town, street || {}, this.theme),
            old = this.standing,
            shaded = built && TownStage.shaded(built.mesh, built.caster)
        this.standing = built && this.cast(this.add(shaded.arrays, {name: "standing", casts: !!built.caster}), shaded)
        this.drop(old)
        const due = (street?.handoffs || []).find(({cart}) => cart === LANDING)
        for (const {moving} of this.built.values()) {
            const sling = moving.get("sling")
            if (!sling) continue
            this.drop(sling.load)
            const load = loadOf(this.theme, due)
            sling.load = load && this.add(load, {to: sling.pan, name: "load"})
            if (load) sling.load.position.y = sling.foot
        }
        this.world.wake()
    }
    /** The meeting doors, as placeDoors of pure/meeting-doors.mjs has them. */
    setMeetings(doors) {
        const old = this.meetings,
            mesh = meshOf(whole =>
                doors.forEach(door =>
                    whole.at(door.at[0], 0, door.at[1], door.turn, () =>
                        drawWaiting(this.theme, "ground", "meetingDoor", whole, door)
                    )
                )
            ),
            arrays = mesh.triangles ? mesh : null
        this.meetings = arrays && this.add(arrays, {name: "meetings"})
        this.drop(old)
        this.targets = this.targets.filter(({isMeeting}) => !isMeeting)
        for (const {id, at: [x, z]} of doors) this.targets.push({kind: "thing", id, isMeeting: true, box: box3({min: [x - 0.7, 0, z - 0.7], max: [x + 0.7, 2.8, z + 0.7]})}) // prettier-ignore
        this.world.wake()
    }
    /** These houses, trees and things, and no others, let what is behind them be seen through them. */
    fade(ids) {
        const wanted = new Set(ids)
        for (const id of wanted)
            if (!this.fades.has(id) && (this.built.has(id) || this.apart.has(id) || this.lone.take(id)))
                this.fades.set(id, {seen: 1, goal: GHOST})
        for (const [id, fade] of this.fades) fade.goal = wanted.has(id) ? GHOST : 1
    }
    /** A faded house is drawn twice: its depth first, so that only what is nearest of it is seen, then its color, thinly. */
    haunt(seconds, still) {
        let moving = false
        for (const [id, fade] of this.fades) {
            const made = this.built.get(id) || this.apart.get(id) || this.lone.get(id)
            const step = still ? 1 : seconds * 4.5
            fade.seen = fade.goal < fade.seen ? Math.max(fade.goal, fade.seen - step) : Math.min(fade.goal, fade.seen + step)
            if (fade.seen !== fade.goal) moving = true
            if (fade.seen >= 1) {
                for (const mesh of made.group.getObjectsByProperty("isMesh", true)) if (!mesh.isHollow) this.whole(mesh)
                ;(made.ghosts || []).forEach(ghost => ghost.parent.remove(ghost))
                made.ghosts = []
                this.free(fade.material)
                this.fades.delete(id)
                if (this.lone.get(id)) this.lone.give(id)
                continue
            }
            if (!fade.material) {
                fade.material = this.own(this.world.material.clone())
                fade.material.transparent = true
                if (made.color) fade.material.color.copy(made.color)
                made.ghosts = []
                for (const mesh of made.group.getObjectsByProperty("isMesh", true)) {
                    mesh.material = fade.material
                    mesh.renderOrder = 3
                    const depth = new THREE.Mesh(mesh.geometry, this.hollow)
                    depth.isHollow = true
                    depth.renderOrder = 2
                    mesh.add(depth)
                    made.ghosts.push(depth)
                }
            }
            fade.material.opacity = fade.seen
            fade.material.emissiveIntensity = this.world.material.emissiveIntensity
        }
        return moving
    }
    whole(mesh) {
        mesh.material = this.world.material
        mesh.renderOrder = 0
    }

    // ---- light and detail ----

    setDark(dark) {
        this.dark = !!dark
        const {world} = this,
            {sky, ground, all, sun, strength, haze, glow} = this.theme.merged("light", dark ? "town/dark" : "town/day")
        world.hemisphere.color.set(sky)
        world.hemisphere.groundColor.set(ground)
        world.hemisphere.intensity = all
        world.sun.color.set(sun)
        world.sun.intensity = strength
        world.scene.fog = this.haze = new THREE.Fog(new THREE.Color(haze), 70, 460)
        world.material.emissiveIntensity = glow
        if (this.pools) this.pools.visible = this.dark
        for (const old of [this.dome, this.clouds]) this.drop(old)
        const unlit = {casts: false, takes: false, material: this.unlit, to: this.sky}
        this.dome = this.add(this.ground("sky", this.dark), {...unlit, name: "sky"})
        this.clouds = this.add(this.ground("clouds", this.dark), {...unlit, name: "clouds"})
        this.dome.renderOrder = -10
        this.clouds.renderOrder = -9
        for (const mesh of [this.dome, this.clouds]) mesh.frustumCulled = false
        if (this.ribbon) this.showPaths()
        this.showLevel()
        world.wake()
    }
    setLevel(level) {
        this.level = level
        this.showLevel()
        this.world.wake()
    }
    /** High shows all; medium leaves out the tufts; low also the clouds, the far trees and roofs, and has simpler trees beside the
     *  streets. From high up nobody sees a tuft or a tree's every leaf at any level. */
    showLevel() {
        const [some, least] = [this.level !== "high", this.level === "low"]
        const show = (meshes, is) => [meshes].flat().forEach(mesh => mesh && (mesh.visible = is))
        show(this.tufts, !some && !this.isHigh)
        show(this.clouds, !least)
        show(this.farTrees, !least)
        show(this.cottages, !least)
        show(this.simple, least || this.isHigh)
        show(this.trees, !least && !this.isHigh)
    }

    // ---- moving ----

    /** Moves what moves by so many seconds, and what does so by itself by as much of them as it is lively; true while anything still does. In
     *  a still world only a fade goes on, at once. */
    update(seconds, {still = false, lively = 1} = {}) {
        const {camera} = this.world
        if (camera) {
            this.sky.position.set(camera.position.x, 0, camera.position.z)
            // seen from high up the whole town is near
            const high = Math.max(0, camera.position.y - 12)
            const isHigh = camera.position.y > (this.isHigh ? 38 : 42)
            if (isHigh !== this.isHigh) {
                this.isHigh = isHigh
                this.showLevel()
                if (this.ribbon) this.showPaths()
            }
            if (this.haze) Object.assign(this.haze, {near: 70 + high * 1.6, far: 460 + high * 2.4})
        }
        this.tell()
        const fading = this.haunt(seconds, still),
            own = still ? 0 : seconds * lively
        if (!own) return fading
        this.time += own
        for (const {moving} of this.built.values())
            for (const [name, {pivot, turns}] of moving)
                if (turns) ["x", "y", "z"].forEach((axis, at) => (pivot.rotation[axis] += (turns[at] || 0) * own))
                else if (name === "wheel") pivot.rotation.x += SPEED.wheel * own
                else if (name === "governor") pivot.rotation.y += SPEED.governor * own
                else if (name === "sling") {
                    pivot.rotation.z = Math.sin(this.time * 0.9) * 0.022
                    pivot.rotation.x = Math.sin(this.time * 0.63) * 0.016
                }
        if (this.clouds) this.clouds.rotation.y += SPEED.clouds * own
        this.flow(own)
        return true
    }
    /** Its clock shows another minute then, a moment into it. */
    due() {
        return 60050 - (Date.now() % 60000)
    }
    /** The clock tells the time of the person's own clock. */
    tell() {
        const now = new Date(),
            minute = now.getHours() * 60 + now.getMinutes()
        for (const made of this.built.values()) {
            const clock = made.moving.get("hands")
            if (!clock?.hands || clock.minute === minute || clock.minute === Infinity) continue
            clock.minute = minute
            clock.extra.forEach(mesh => this.drop(mesh))
            const {draw} = clock.hands
            try {
                clock.extra = [this.add(draw ? draw(minute) : handsAt(clock, minute), {to: clock.pivot, name: "hands"})]
            } catch (err) {
                // it would be tried again with every picture
                clock.minute = Infinity
                this.report("the hands of the clock", err)
            }
        }
    }
    flow(seconds) {
        if (!this.streaks) return
        const matrix = (this.matrix ||= new THREE.Matrix4()),
            {array} = this.streaks.instanceMatrix
        this.flows.forEach((glint, index) => {
            const {line, id, side, size} = glint
            glint.at += (seconds * SPEED.glints * (id === "river" ? 1 : 1.5)) / 1.6
            if (glint.at >= line.length - 1.01) glint.at = 0
            const at = Math.floor(glint.at),
                part = glint.at - at,
                [a, b] = [line[at], line[at + 1]],
                long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
                [dx, dz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
            const x = a[0] + (b[0] - a[0]) * part - dz * side,
                z = a[1] + (b[1] - a[1]) * part + dx * side
            matrix.set(dz * size, 0, dx * size, x, 0, 1, 0, this.waterAt(id, z), -dx * size, 0, dz * size, z, 0, 0, 0, 1)
            matrix.toArray(array, index * 16)
        })
        this.streaks.instanceMatrix.needsUpdate = true
    }
    waterAt(id, z) {
        return surfaceOf(id, z) + 0.02
    }

    dispose() {
        this.closed = true
        const {material} = this.world
        material.emissiveMap = null
        material.emissiveIntensity = 0
        material.needsUpdate = true
        this.free(...this.owned)
        this.group.clear()
    }
}
