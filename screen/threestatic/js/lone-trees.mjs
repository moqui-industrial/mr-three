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
// Trees that stand before the person. A tree is one of many in a mesh of instances, of which none can be seen through by itself: while it is
// in the way it is taken out of them and stands alone, and town-stage.mjs fades it as it fades a house.
import {THREE} from "./kit.mjs"
import {treeId} from "./pure/blocks.mjs"

export class LoneTrees {
    constructor() {
        this.kinds = []
        this.alone = new Map() // by tree: {group, color, places}
    }
    /** The trees of a mesh of instances, in its order. */
    add(mesh, places) {
        this.kinds.push({mesh, orders: new Map(places.map((tree, order) => [treeId(tree), order]))})
        return mesh
    }
    get(id) {
        return this.alone.get(id)
    }
    /** Has a tree stand alone, as it is drawn at this level; false where there is none, or not yet. */
    take(id) {
        const places = this.kinds.filter(({orders}) => orders.has(id)).map(({mesh, orders}) => ({mesh, order: orders.get(id)})),
            shown = places.find(({mesh}) => mesh.visible)
        if (!shown || this.alone.has(id)) return !!shown
        const {mesh, order} = shown,
            tree = new THREE.Mesh(mesh.geometry, mesh.material),
            group = new THREE.Group(),
            color = new THREE.Color()
        for (const place of places) place.mesh.getMatrixAt(place.order, (place.matrix = new THREE.Matrix4()))
        mesh.getColorAt(order, color)
        tree.applyMatrix4(shown.matrix)
        for (const name of ["castShadow", "receiveShadow", "onBeforeShadow", "onAfterShadow"]) tree[name] = mesh[name]
        group.add(tree)
        mesh.parent.add(group)
        this.alone.set(id, {group, color, places})
        const none = new THREE.Matrix4().makeScale(0, 0, 0)
        for (const place of places) this.put(place, none)
        return true
    }
    /** Back among the others. */
    give(id) {
        const {group, places} = this.alone.get(id)
        this.alone.delete(id)
        group.parent.remove(group)
        for (const place of places) this.put(place, place.matrix)
    }
    put({mesh, order}, matrix) {
        mesh.setMatrixAt(order, matrix)
        mesh.instanceMatrix.needsUpdate = true
    }
}
