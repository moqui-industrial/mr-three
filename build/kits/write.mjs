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
// Writes a kit: one .glb of named nodes that share one untextured material, compressed with meshopt.

import {Document, NodeIO} from "@gltf-transform/core"
import {EXTMeshoptCompression, KHRMeshQuantization} from "@gltf-transform/extensions"
import {MeshoptDecoder, MeshoptEncoder} from "meshoptimizer"
import {pick} from "./geometry.mjs"

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])

/** Reads and writes .glb files with the two extensions the kits use. */
export function kitIO() {
    return new NodeIO()
        .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
        .registerDependencies({"meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder})
}

/** Weights as bytes that add up to exactly 255, the rest given to the greatest. */
function byteWeights(weights) {
    const bytes = new Uint8Array(weights.length)
    for (let at = 0; at < weights.length; at += 4) {
        const four = Array.from(weights.subarray(at, at + 4))
        const sum = four.reduce((total, weight) => total + weight, 0)
        const rounded = four.map(weight => Math.round((weight / sum) * 255))
        rounded[four.indexOf(Math.max(...four))] += 255 - rounded.reduce((total, weight) => total + weight, 0)
        bytes.set(rounded, at)
    }
    return bytes
}

export class KitWriter {
    constructor(name) {
        this.document = new Document()
        this.document.createExtension(KHRMeshQuantization).setRequired(true)
        this.document
            .createExtension(EXTMeshoptCompression)
            .setRequired(true)
            .setEncoderOptions({method: EXTMeshoptCompression.EncoderMethod.FILTER})
        this.buffer = this.document.createBuffer()
        this.scene = this.document.createScene(name)
        this.document.getRoot().setDefaultScene(this.scene)
        this.material = this.document.createMaterial("palette").setRoughnessFactor(1).setMetallicFactor(0)
    }

    accessor(type, array, normalized = false) {
        return this.document.createAccessor().setType(type).setArray(array).setNormalized(normalized).setBuffer(this.buffer)
    }

    /** A mesh of a welded part, its triangles and vertices put in the order that packs and draws best. */
    mesh(name, part) {
        const index = part.index.slice()
        const [remap, count] = MeshoptEncoder.reorderMesh(index, true, true)
        const order = new Array(count)
        remap.forEach((to, from) => {
            if (to !== 0xffffffff) order[to] = from
        })
        const {position, normal, uv, joints, weights} = pick(part, order, index)
        const primitive = this.document
            .createPrimitive()
            .setMaterial(this.material)
            .setIndices(this.accessor("SCALAR", count > 65535 ? index : Uint16Array.from(index)))
            .setAttribute("POSITION", this.accessor("VEC3", position))
            .setAttribute("NORMAL", this.accessor("VEC3", normal))
            .setAttribute(
                "TEXCOORD_0",
                this.accessor(
                    "VEC2",
                    Uint16Array.from(uv, value => Math.round(value * 65535)),
                    true
                )
            )
        if (joints) {
            primitive
                .setAttribute("JOINTS_0", this.accessor("VEC4", Uint8Array.from(joints)))
                .setAttribute("WEIGHTS_0", this.accessor("VEC4", byteWeights(weights), true))
        }
        return this.document.createMesh(name).addPrimitive(primitive)
    }

    async bytes() {
        return Buffer.from(await kitIO().writeBinary(this.document))
    }
}
