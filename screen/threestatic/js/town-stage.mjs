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
// The town as a stage of the world: the ground, each district in one draw call, the moving parts and the trees, one person,
// and as many others as asked for on fixed walks.
import {THREE} from "./kit.mjs"
import {piece} from "./kits.mjs"
import {geometryOf} from "./material.mjs"
import {Figure, WALK, figureMaker} from "./figures.mjs"
import {GATE, STREETS, houseOfPath, lengthOf} from "./pure/town.mjs"
import {buildTown} from "./pure/scenery.mjs"

export class TownStage {
    static async make(world) {
        const part = name =>
            import("./pure/" + name + ".mjs").catch(err => {
                console.warn("Village: no " + name + " yet", err)
                return null
            })
        const [landmarks, nature] = await Promise.all([part("landmarks"), part("nature")])
        return new TownStage(world, buildTown({landmarks, nature}), nature, await figureMaker(world))
    }
    constructor(world, town, nature, makeFigure) {
        this.world = world
        this.group = new THREE.Group()
        this.houses = town.houses
        this.makeFigure = makeFigure
        this.others = []
        this.moving = []
        this.owned = []
        const add = (arrays, {casts = true, takes = true} = {}) => {
            const geometry = geometryOf(arrays),
                mesh = new THREE.Mesh(geometry, world.material)
            mesh.castShadow = casts
            mesh.receiveShadow = takes
            this.owned.push(geometry)
            this.group.add(mesh)
            return mesh
        }
        add(town.ground, {casts: false})
        for (const {id, mesh} of town.districts) add(mesh).name = "district " + id
        for (const part of town.moving) {
            const mesh = add(part.mesh)
            mesh.position.set(...part.at)
            mesh.rotation.order = "YXZ"
            mesh.rotation.y = part.turn + (part.face || 0)
            // the town clock tells the time it was opened at
            const now = new Date(),
                minutes = now.getHours() * 60 + now.getMinutes()
            if (part.name === "hour") mesh.rotation.z = (-minutes / 720) * Math.PI * 2
            if (part.name === "minute") mesh.rotation.z = (-minutes / 60) * Math.PI * 2
            if (part.stretch) mesh.scale.y = part.stretch
            this.moving.push({...part, object: mesh})
        }
        if (nature && town.trees.length) this.plant(nature, town.trees)
        this.targets = town.houses.map(house => ({
            house,
            box: new THREE.Box3(new THREE.Vector3(...house.box.min), new THREE.Vector3(...house.box.max))
        }))
        this.blocks = town.houses.map(house => house.box)
        this.triangles = [town.ground, ...town.districts.map(district => district.mesh)].reduce(
            (sum, mesh) => sum + mesh.triangles,
            0
        )
        this.person = makeFigure(0)
        this.person.stand([GATE[0], GATE[1] - 4], Math.PI)
        this.group.add(this.person.group)
        this.onTravel = null
    }
    plant(nature, trees) {
        const kinds = [1, 2, 3].map(seed => geometryOf(nature.buildTree({seed})))
        kinds.forEach((geometry, kind) => {
            const mine = trees.filter((_, at) => at % kinds.length === kind),
                mesh = new THREE.InstancedMesh(geometry, this.world.material, mine.length)
            const matrix = new THREE.Matrix4(),
                turn = new THREE.Quaternion(),
                up = new THREE.Vector3(0, 1, 0)
            mine.forEach((tree, at) =>
                mesh.setMatrixAt(
                    at,
                    matrix.compose(
                        new THREE.Vector3(tree.at[0], 0, tree.at[1]),
                        turn.setFromAxisAngle(up, tree.turn),
                        new THREE.Vector3(tree.size, tree.size, tree.size)
                    )
                )
            )
            mesh.castShadow = mesh.receiveShadow = true
            this.owned.push(geometry, mesh)
            this.group.add(mesh)
        })
    }
    houseAt(path) {
        const found = houseOfPath(path)
        return found && this.houses.find(house => house.id === found.id)
    }

    /** Send the person to a spot. Over a long way they are set down near its end and walk the rest: travel, not a hike. */
    travel(to, heading, {far = 26} = {}) {
        this.held = null
        const from = this.person.at,
            dx = to[0] - from[0],
            dz = to[1] - from[1],
            length = Math.hypot(dx, dz)
        if (length < 0.05) {
            this.person.stand(to, heading)
            return 0
        }
        const begin = length > far ? [to[0] - (dx / length) * 6, to[1] - (dz / length) * 6] : from
        const seconds = this.person.walk([begin, to])
        this.person.arrived = () => {
            if (heading !== undefined) this.person.stand(to, heading)
        }
        this.world.wake()
        return seconds
    }
    /** So many other people on fixed walks along the streets. */
    people(count) {
        while (this.others.length > count) this.group.remove(this.others.pop().group)
        while (this.others.length < count) {
            const at = this.others.length,
                street = STREETS[at % STREETS.length],
                side = at % 2 ? 0.9 : -0.9
            const there = street.map(([x, z]) => [x + side, z + side * 0.6]),
                line = there.concat(there.slice().reverse())
            const other = this.makeFigure(at + 1)
            const length = lengthOf(line)
            other.walk(line, {round: true, speed: WALK * (0.8 + (at % 5) * 0.09), start: length * ((at * 0.37) % 1)})
            this.others.push(other)
            this.group.add(other.group)
        }
        this.world.wake()
    }
    /** The barn's sling carries what waits at receiving: nothing at zero or with no reading, one crate to 4, two to 19, then three. */
    async showQueue(waiting) {
        const sling = this.moving.find(part => part.name === "sling")
        if (!sling) return
        const crates = !waiting ? 0 : waiting < 5 ? 1 : waiting < 20 ? 2 : 3
        if (this.crates === crates) return
        this.crates = crates
        const one = crates ? await piece("furniture", "crate", this.world.material) : null
        for (const old of sling.object.children.slice()) sling.object.remove(old)
        // on the sling's pan, which hangs below its hook
        const pan = sling.mesh.bounds.min[1] + 0.06,
            places = [
                [-0.32, 0, 0],
                [0.34, 0, 0.06],
                [0, 0.56, 0.02]
            ]
        for (let at = 0; at < crates; at++) {
            const crate = one.clone()
            crate.scale.multiplyScalar(0.8)
            crate.position.set(places[at][0], pan + places[at][1], places[at][2])
            crate.rotation.y = at * 0.35
            sling.object.add(crate)
        }
        this.world.wake()
    }
    update(seconds) {
        let moving = this.person.update(seconds)
        for (const other of this.others) moving = other.update(seconds) || moving
        // the goal itself, not look(), which would ask for a frame each time
        this.world.goal.target = this.held || [this.person.at[0], 0, this.person.at[1]]
        return moving
    }
    dispose() {
        this.owned.forEach(one => one.dispose())
    }
}
export {Figure}
