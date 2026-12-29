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
// The people of the distance (pure/crowd.mjs) in the world: all of them and what lies on the ground by them are one mesh, and the soft spots under
// their feet another. So they are two calls, whoever is there. They throw no shadow, which the spots stand for.
import {THREE} from "./kit.mjs"
import {Throng} from "./pure/crowd.mjs"

/** At most so many: the nearest 50 are told of, seen in full and veiled each. */
const MOST = 100
/** From so far off, in metres from the camera, they are drawn plainer. */
const PLAIN = 22
/** WebGL's DYNAMIC_DRAW: what the card is told of arrays that are written for each picture. */
const OFTEN = 0x88e8
/** What they are at most, in calls. */
export const CALLS = 2

export class Crowd {
    constructor(world, theme = null) {
        this.world = world
        this.group = new THREE.Group()
        // what the last picture had of them
        this.calls = this.triangles = 0
        this.throng = new Throng(theme)
        this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), world.material)
        this.ground = new THREE.MeshBasicMaterial({color: "#1E2A26", transparent: true, opacity: 0.24, depthWrite: false})
        const spot = new THREE.CircleGeometry(0.36, 10)
        spot.rotateX(-Math.PI / 2)
        this.spots = new THREE.InstancedMesh(spot, this.ground, MOST)
        this.spots.renderOrder = 1
        this.place = new THREE.Matrix4()
        for (const mesh of [this.mesh, this.spots]) {
            // they are all over the place, and those out of sight are left out one by one
            Object.assign(mesh, {frustumCulled: false, visible: false})
            this.group.add(mesh)
        }
    }
    /** Draws those given and nobody else: each {x, z, heading, gait, phase, look, act, since}, or with isVeiled {x, z, heading} alone. shapes: what
     *  else there is, each {what (one of SHAPES), x, y, z, heading, scale}. */
    show(people, shapes = []) {
        const {throng, spots, mesh, place} = this,
            {x: cx, y: cy, z: cz} = this.world.camera.position,
            all = people.slice(0, MOST)
        throng.begin()
        all.forEach((one, at) => {
            const {x, z} = one
            spots.setMatrixAt(at, place.makeTranslation(x, 0.03, z))
            if (one.isVeiled) throng.shape("veil", one)
            else throng.person(one, Math.hypot(x - cx, cy, z - cz) > PLAIN)
        })
        for (const {what, ...how} of shapes) throng.shape(what, how)
        spots.count = all.length
        spots.visible = all.length > 0
        spots.instanceMatrix.needsUpdate = true
        mesh.visible = throng.count > 0
        this.calls = Number(mesh.visible) + Number(spots.visible)
        this.triangles = throng.count / 3 + all.length * 10
        if (!throng.count) return
        if (this.size !== throng.size) this.take()
        const {geometry} = mesh
        geometry.setDrawRange(0, throng.count)
        for (const [list, used] of [
            ...Object.values(geometry.attributes).map(list => [list, throng.vertices]),
            [geometry.index, throng.count]
        ]) {
            list.clearUpdateRanges()
            list.addUpdateRange(0, used * list.itemSize)
            list.needsUpdate = true
        }
    }
    /** The arrays have room for more than before, which a geometry on the card has not. */
    take() {
        const {throng, mesh} = this,
            geometry = new THREE.BufferGeometry(),
            listOf = (array, each) => new THREE.BufferAttribute(array, each).setUsage(OFTEN)
        geometry.setAttribute("position", listOf(throng.positions, 3))
        geometry.setAttribute("normal", listOf(throng.normals, 3))
        geometry.setAttribute("uv", listOf(throng.uvs, 2))
        geometry.setIndex(listOf(throng.indices, 1))
        mesh.geometry.dispose()
        mesh.geometry = geometry
        this.size = throng.size
    }
    dispose() {
        this.mesh.geometry.dispose()
        this.spots.geometry.dispose()
        this.spots.dispose()
        this.ground.dispose()
    }
}
