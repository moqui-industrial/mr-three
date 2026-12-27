/*
This software is in the public domain under CC0 1.0 Universal plus a
Grant of Patent License.

To the extent possible under law, the author(s) have dedicated all
copyright and related and neighboring rights to this software to the
public domain worldwide. This software is distributed without any
warranty.

You should have received a copy of the CC0 Public Domain Dedication
along with this software (see the LICENSE.md file). If not, see
<http://creativecommons.org/publicdomain/zero/1.0/>.
*/
// The dots on the ground that lead the person on (way.mjs), in the street as in a room: one mesh, of which those they have passed are not
// drawn. The dots themselves are of pure/ribbon.mjs.
import {THREE} from "./kit.mjs"
import {geometryOf} from "./material.mjs"
import {buildDots} from "./pure/ribbon.mjs"

export class Guide {
    constructor(world) {
        Object.assign(this, {world, mesh: null, dots: [], each: 0})
        // as the paths of the business lie (town-stage.mjs), and over them
        this.material = new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -24}) // prettier-ignore
    }
    set(line, look = {}) {
        if (this.mesh) {
            this.world.scene.remove(this.mesh)
            this.mesh.geometry.dispose()
        }
        this.mesh = null
        const made = line && buildDots(line, look)
        this.dots = made ? made.dots : []
        if (!made || !made.dots.length) return
        this.each = (made.arrays.triangles * 3) / made.dots.length
        this.mesh = new THREE.Mesh(geometryOf(made.arrays), this.material)
        this.mesh.name = "guide"
        this.mesh.renderOrder = -1
        this.mesh.raycast = () => {}
        this.world.scene.add(this.mesh)
    }
    /** The dot they are at, and how far beside it they stand. */
    nearest(at) {
        let best = {index: 0, far: Infinity}
        this.dots.forEach(([x, z], index) => {
            const far = Math.hypot(x - at[0], z - at[1])
            if (far < best.far) best = {index, far}
        })
        return best
    }
    beside(at) {
        return this.dots.length ? this.nearest(at).far : 0
    }
    /** Only the dots before them. */
    trim(at) {
        if (!this.mesh) return
        const {index, far} = this.nearest(at),
            from = Math.min(this.dots.length, index + (far < 1 ? 1 : 0))
        this.mesh.geometry.setDrawRange(from * this.each, Infinity)
    }
    dispose() {
        this.set(null)
        this.material.dispose()
    }
}
