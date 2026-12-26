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
// Geometry as the pipeline works on it. A part is one mesh of a source in world space, with plain arrays:
//   { name, position, normal, uv, index, joints?, weights?, image, factor }
// where image is { width, height, data (RGBA) } or null and factor the material's own color, linear.

import path from "node:path"
import {GLB_BUFFER, Logger, NodeIO, Verbosity} from "@gltf-transform/core"
import {PNG} from "pngjs"

/** The JSON and binary chunk of a .glb, copied so that typed arrays over it are aligned. */
function openGlb(bytes) {
    if (bytes.readUInt32LE(0) !== 0x46546c67 || bytes.readUInt32LE(4) !== 2) throw new Error("not a glTF 2 .glb")
    const jsonLength = bytes.readUInt32LE(12)
    const json = JSON.parse(bytes.toString("utf8", 20, 20 + jsonLength))
    const at = 20 + jsonLength
    const resources = {}
    if (at < bytes.length) resources[GLB_BUFFER] = new Uint8Array(bytes.subarray(at + 8, at + 8 + bytes.readUInt32LE(at)))
    return {json, resources}
}

/**
 * Opens a .gltf or .glb of a source. Its buffers and images come through source.read, so only checked files are used.
 */
export async function readDocument(source, file) {
    const bytes = source.read(file)
    const packed = file.endsWith(".glb") ? openGlb(bytes) : {json: JSON.parse(bytes.toString("utf8")), resources: {}}
    for (const {uri} of [...(packed.json.buffers ?? []), ...(packed.json.images ?? [])]) {
        if (!uri || uri.startsWith("data:") || packed.resources[uri]) continue
        const beside = path.posix.join(path.posix.dirname(file), decodeURIComponent(uri))
        packed.resources[uri] = new Uint8Array(source.read(beside))
    }
    // Kenney's files name the texture transform extension without using it. One that moved the texture would color
    // wrongly.
    for (const material of packed.json.materials ?? []) {
        const {texCoord, ...moves} = material.pbrMetallicRoughness?.baseColorTexture?.extensions?.KHR_texture_transform ?? {}
        if (texCoord || Object.keys(moves).length) throw new Error(`${file} moves its texture, which is not read here`)
    }
    return new NodeIO().setLogger(new Logger(Verbosity.ERROR)).readJSON(packed)
}

const point = (m, x, y, z) => [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14]
]
const unit = v => {
    const length = Math.hypot(...v) || 1
    return v.map(value => value / length)
}
/** A normal under a matrix, by the cofactors of its upper 3x3, so a mirrored or stretched node is right too. */
function turned(m, [x, y, z]) {
    const [a, b, c, d, e, f, g, h, i] = [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]]
    return unit([
        (e * i - f * h) * x + (f * g - d * i) * y + (d * h - e * g) * z,
        (c * h - b * i) * x + (a * i - c * g) * y + (b * g - a * h) * z,
        (b * f - c * e) * x + (c * d - a * f) * y + (a * e - b * d) * z
    ])
}
const determinant = m =>
    m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2])

/** Moves a part by a column-major 4x4 matrix. A mirroring one also turns the triangles round. */
export function transform(part, m) {
    for (let at = 0; at < part.position.length; at += 3) {
        part.position.set(point(m, ...part.position.subarray(at, at + 3)), at)
        part.normal.set(turned(m, part.normal.subarray(at, at + 3)), at)
    }
    if (determinant(m) < 0) {
        for (let at = 0; at < part.index.length; at += 3) {
            ;[part.index[at + 1], part.index[at + 2]] = [part.index[at + 2], part.index[at + 1]]
        }
    }
    return part
}

/** The matrix that scales, then turns about y by degrees, then moves. */
export function placing({scale = 1, turn = 0, at = [0, 0, 0]} = {}) {
    const [c, s] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)]
    const [x, y, z] = Array.isArray(scale) ? scale : [scale, scale, scale]
    return [c * x, 0, -s * x, 0, 0, y, 0, 0, s * z, 0, c * z, 0, ...at, 1]
}

/**
 * The mesh parts of a document, one per primitive, moved to world space. With `nodes` only the nodes of those names,
 * and then all of them must be there. A skinned mesh stays in its bind pose, which is where its joints expect it.
 */
export function partsOf(document, {nodes, skip = []} = {}) {
    const parts = []
    const images = new Map()
    const imageOf = texture => {
        if (!texture) return null
        if (!images.has(texture)) images.set(texture, PNG.sync.read(Buffer.from(texture.getImage())))
        return images.get(texture)
    }
    for (const node of document.getRoot().listNodes()) {
        const mesh = node.getMesh()
        const name = node.getName()
        if (!mesh || (nodes && !nodes.includes(name)) || skip.includes(name)) continue
        for (const primitive of mesh.listPrimitives()) {
            if (primitive.getMode() !== 4) throw new Error(`${name} is not made of triangles`)
            const read = semantic => {
                const accessor = primitive.getAttribute(semantic)
                if (!accessor) return null
                const [size, values] = [
                    accessor.getElementSize(),
                    new Float32Array(accessor.getCount() * accessor.getElementSize())
                ]
                for (let i = 0; i < accessor.getCount(); i++) values.set(accessor.getElement(i, []), i * size)
                return values
            }
            const position = read("POSITION")
            const count = position.length / 3
            const material = primitive.getMaterial()
            const part = {
                name,
                node,
                position,
                normal: read("NORMAL"),
                uv: read("TEXCOORD_0") ?? new Float32Array(count * 2),
                index: Uint32Array.from(primitive.getIndices()?.getArray() ?? Array.from({length: count}, (_, i) => i)),
                joints: read("JOINTS_0"),
                weights: read("WEIGHTS_0"),
                skin: node.getSkin(),
                image: imageOf(material?.getBaseColorTexture()),
                factor: material?.getBaseColorFactor() ?? [1, 1, 1, 1]
            }
            if (!part.normal) throw new Error(`${name} has no normals`)
            parts.push(part.skin ? part : transform(part, node.getWorldMatrix()))
        }
    }
    const missing = (nodes ?? []).filter(name => !parts.some(part => part.name === name))
    if (missing.length) throw new Error(`no mesh node ${missing.join(", ")}`)
    return parts
}

/** The least and greatest corner of some parts. */
export function boundsOf(parts) {
    const [min, max] = [
        [Infinity, Infinity, Infinity],
        [-Infinity, -Infinity, -Infinity]
    ]
    for (const {position, index} of parts) {
        for (const vertex of index) {
            for (let axis = 0; axis < 3; axis++) {
                min[axis] = Math.min(min[axis], position[vertex * 3 + axis])
                max[axis] = Math.max(max[axis], position[vertex * 3 + axis])
            }
        }
    }
    return {min, max}
}

const toSrgb = value => Math.round(255 * (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055))
/** The sRGB color [r, g, b], 0 to 255, a part's material gives at a texture coordinate, before any light. */
export function colorAt(part, u, v) {
    if (!part.image) return part.factor.slice(0, 3).map(toSrgb)
    const {width, height, data} = part.image
    const x = Math.min(width - 1, Math.floor((u - Math.floor(u)) * width))
    const y = Math.min(height - 1, Math.floor((v - Math.floor(v)) * height))
    return Array.from(data.subarray((y * width + x) * 4, (y * width + x) * 4 + 3))
}

/** The parts as one: arrays joined, indexes moved along. Parts to join all have joints or none has. */
export function join(parts) {
    const total = key => parts.reduce((sum, part) => sum + (part[key]?.length ?? 0), 0)
    const all = {}
    for (const key of ["position", "normal", "uv", "joints", "weights", "index"]) {
        if (!parts[0][key]) continue
        all[key] = key === "index" ? new Uint32Array(total(key)) : new Float32Array(total(key))
        let [at, vertices] = [0, 0]
        for (const part of parts) {
            all[key].set(key === "index" ? part.index.map(vertex => vertex + vertices) : part[key], at)
            at += part[key].length
            vertices += part.position.length / 3
        }
    }
    return all
}

/**
 * Drops the triangles that lie wholly inside one of the boxes [low, high]: faces nobody can see once pieces are joined.
 */
export function cut(part, boxes) {
    const inside = (vertex, [low, high]) =>
        [0, 1, 2].every(axis => part.position[vertex * 3 + axis] >= low[axis] && part.position[vertex * 3 + axis] <= high[axis])
    const index = []
    for (let at = 0; at < part.index.length; at += 3) {
        const corners = part.index.subarray(at, at + 3)
        if (!boxes.some(box => corners.every(vertex => inside(vertex, box)))) index.push(...corners)
    }
    return {...part, index: Uint32Array.from(index)}
}

/** Places are kept to half a millimetre, which is finer than any pack was drawn. */
const GRID = 2048
const snap = value => Math.round(value * GRID) / GRID + 0

/**
 * One vertex for corners that share place, normal, color and skin, and no triangle without area. The normals stay as
 * the pack drew them: a hard edge has two normals at one place, so it stays two vertices.
 */
export function weld(part) {
    const seen = new Map()
    const from = []
    const position = part.position.map(snap)
    const to = part.index.map(vertex => {
        const key = [
            ...position.subarray(vertex * 3, vertex * 3 + 3),
            ...part.normal.subarray(vertex * 3, vertex * 3 + 3).map(n => Math.round(n * 127)),
            ...part.uv.subarray(vertex * 2, vertex * 2 + 2),
            ...(part.joints?.subarray(vertex * 4, vertex * 4 + 4) ?? []),
            ...(part.weights?.subarray(vertex * 4, vertex * 4 + 4).map(w => Math.round(w * 255)) ?? [])
        ].join()
        if (!seen.has(key)) {
            seen.set(key, from.length)
            from.push(vertex)
        }
        return seen.get(key)
    })
    const index = []
    for (let at = 0; at < to.length; at += 3) {
        const [a, b, c] = to.subarray(at, at + 3)
        const [pa, pb, pc] = [a, b, c].map(n => position.subarray(from[n] * 3, from[n] * 3 + 3))
        const [ab, ac] = [pb.map((value, n) => value - pa[n]), pc.map((value, n) => value - pa[n])]
        const area = Math.hypot(ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0])
        if (area > 0) index.push(a, b, c)
    }
    return pick({...part, position}, from, Uint32Array.from(index))
}

/** A part with only the listed vertices, in that order, and an index that already counts by it. */
export function pick(part, vertices, index) {
    const out = {index}
    for (const [key, width] of [
        ["position", 3],
        ["normal", 3],
        ["uv", 2],
        ["joints", 4],
        ["weights", 4]
    ]) {
        if (!part[key]) continue
        out[key] = new Float32Array(vertices.length * width)
        vertices.forEach((vertex, at) => out[key].set(part[key].subarray(vertex * width, vertex * width + width), at * width))
    }
    return out
}
