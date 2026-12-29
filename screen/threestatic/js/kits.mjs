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
// The converted kits (kits/index.json, made by build/kits): a .glb each, asked for by its content's hash so it is kept a year,
// its pieces drawn with the world's one palette material.
import {THREE, models} from "./kit.mjs"

const KITS = "/threestatic/kits/"
let index = null
const loaded = new Map()

export function kitIndex() {
    return (
        index ||
        (index = fetch(KITS + "index.json", {cache: "no-cache", credentials: "same-origin"})
            .then(answer => {
                if (!answer.ok) throw new Error("HTTP " + answer.status + " for " + KITS + "index.json")
                return answer.json()
            })
            .catch(err => {
                index = null
                throw err
            }))
    )
}

/** A kit by its name in the index: the glTF as GLTFLoader gives it, {scene, animations}. Loaded once. */
export function kit(name) {
    if (!loaded.has(name))
        loaded.set(
            name,
            (async () => {
                const [{kits}, {GLTFLoader, MeshoptDecoder}] = await Promise.all([kitIndex(), models()])
                const entry = Array.isArray(kits) ? kits.find(one => one.name === name) : kits[name]
                if (!entry) throw new Error("No kit " + name)
                const loader = new GLTFLoader()
                loader.setMeshoptDecoder(MeshoptDecoder)
                return loader.loadAsync(KITS + entry.file + "?v=" + entry.sha256.slice(0, 16))
            })().catch(err => {
                loaded.delete(name)
                throw err
            })
        )
    return loaded.get(name)
}

/** A piece of a kit, a copy that shares the kit's geometry, in the world's material. */
export async function piece(kitName, name, material) {
    const {scene} = await kit(kitName)
    const found = scene.getObjectByName(name)
    if (!found) throw new Error("Kit " + kitName + " has no piece " + name)
    const copy = found.clone(true)
    copy.position.set(0, 0, 0)
    dress(copy, material)
    return copy
}

export function dress(object, material) {
    object.traverse(part => {
        if (!part.isMesh) return
        part.material = material
        part.castShadow = part.receiveShadow = true
    })
    return object
}

/** A piece of a kit where it stands in its file, as plain arrays (pure/mesh.mjs). */
export function arraysOf(mesh) {
    mesh.updateMatrix()
    const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrix),
        read = (name, size) => {
            const attribute = geometry.getAttribute(name),
                list = new Float32Array(attribute.count * size)
            for (let at = 0; at < attribute.count; at++)
                for (let part = 0; part < size; part++) list[at * size + part] = attribute.getComponent(at, part)
            return list
        }
    geometry.computeBoundingBox()
    const {min, max} = geometry.boundingBox,
        indices = Uint32Array.from(geometry.index.array)
    const arrays = {
        positions: read("position", 3),
        normals: read("normal", 3),
        uvs: read("uv", 2),
        indices,
        triangles: indices.length / 3,
        bounds: {min: min.toArray(), max: max.toArray()}
    }
    geometry.dispose()
    return arrays
}

/** The most bytes of a kit that a theme pack brings. */
const MOST = 4e6
/** The pieces of a glTF file that is none of the village's own, as arrays by their names. Nothing of the file itself is kept: no geometry, no material
 *  and no picture of it comes to the card, as all is painted by the palette. */
export async function piecesOf(address) {
    const [{GLTFLoader, MeshoptDecoder}, answer] = await Promise.all([models(), fetch(address, {credentials: "same-origin"})])
    if (!answer.ok) throw new Error(`HTTP ${answer.status} for ${address}`)
    const bytes = await answer.arrayBuffer()
    if (bytes.byteLength > MOST) throw new Error(`${address} has ${bytes.byteLength} bytes, and ${MOST} are the most`)
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    const {scene} = await loader.parseAsync(bytes, ""),
        pieces = new Map()
    scene.updateMatrixWorld(true)
    scene.traverse(part => {
        if (part.isMesh && part.name) pieces.set(part.name, arraysOf(part))
        for (const one of [part.geometry, ...[part.material].flat()]) if (one) one.dispose()
    })
    return pieces
}

export {THREE}
