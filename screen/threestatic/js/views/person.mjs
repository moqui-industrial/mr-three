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
// A person of the people kit standing still, to measure against: posed once and kept as plain geometry, with the feet at 0, so a
// picture draws it without a skeleton or a clip.
import {THREE, models} from "../kit.mjs"
import {kit} from "../kits.mjs"

const BODY = "townswoman",
    POSE = "idle"

let made = null
/** {geometry, height}, its height in the pose in metres. Made once for the page; a failure is not kept. */
export function person() {
    return (
        made ||
        (made = make().catch(err => {
            made = null
            throw err
        }))
    )
}

async function make() {
    const [people, {cloneSkinned}] = await Promise.all([kit("people"), models()])
    const object = cloneSkinned(people.scene)
    const body = object.getObjectByName(BODY),
        clip = people.animations.find(({name}) => name === POSE)
    if (!body || !body.isSkinnedMesh || !clip) throw new Error("The people kit has no " + (clip ? BODY : POSE))
    const mixer = new THREE.AnimationMixer(object)
    mixer.clipAction(clip).play()
    mixer.update(0)
    object.updateMatrixWorld(true)
    const from = body.geometry,
        count = from.attributes.position.count
    const positions = new Float32Array(count * 3),
        normals = new Float32Array(count * 3)
    const point = new THREE.Vector3(),
        tip = new THREE.Vector3()
    for (let at = 0; at < count; at++) {
        body.getVertexPosition(at, point).applyMatrix4(body.matrixWorld)
        // a normal is moved as the short way from the point to one beside it
        tip.fromBufferAttribute(from.attributes.normal, at)
            .multiplyScalar(0.01)
            .add(new THREE.Vector3().fromBufferAttribute(from.attributes.position, at))
        body.applyBoneTransform(at, tip).applyMatrix4(body.matrixWorld)
        tip.sub(point).normalize()
        point.toArray(positions, at * 3)
        tip.toArray(normals, at * 3)
    }
    mixer.uncacheRoot(object)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3))
    geometry.setAttribute("uv", from.attributes.uv.clone())
    geometry.setIndex(from.index.clone())
    geometry.computeBoundingBox()
    const {min, max} = geometry.boundingBox
    geometry.translate(-(min.x + max.x) / 2, -min.y, 0)
    return {geometry, height: max.y - min.y}
}
