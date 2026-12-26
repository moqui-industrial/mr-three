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
// The converted kits are what index.json says and keep their promises: palette colors only, no image, within the
// limits. Run with: node --test test/js/kits.test.mjs. It needs no npm package, no network and no source pack.

import assert from "node:assert/strict"
import {createHash} from "node:crypto"
import {mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from "node:fs"
import {tmpdir} from "node:os"
import path from "node:path"
import {test} from "node:test"
import {fileURLToPath} from "node:url"
import {Source} from "../../build/kits/sources.mjs"
import {COLUMNS, SHADES} from "../../screen/threestatic/js/pure/palette.mjs"

const KITS = fileURLToPath(new URL("../../screen/threestatic/kits/", import.meta.url))
const {kits} = JSON.parse(readFileSync(path.join(KITS, "index.json"), "utf8"))
/** Most triangles a class may have, unless its entry says why (impl-initial 6.2). */
const LIMITS = {house: 2500, figure: 6000, "figure-far": 1500, prop: 500}
const MOST_BYTES = 4 * 1024 * 1024
const hashOf = bytes => createHash("sha256").update(bytes).digest("hex")

/** The JSON of a .glb and its one binary chunk. */
function openGlb(bytes) {
    assert.equal(bytes.toString("latin1", 0, 4), "glTF")
    assert.equal(bytes.readUInt32LE(8), bytes.length)
    const length = bytes.readUInt32LE(12)
    return {json: JSON.parse(bytes.toString("utf8", 20, 20 + length)), binary: bytes.subarray(28 + length)}
}

/**
 * Decodes a meshopt vertex buffer, version 0: per block and byte lane, groups of 16 zigzag deltas in 0, 2, 4 or 8 bits.
 */
function decodeVertices(source, count, stride) {
    assert.equal(source[0], 0xa0, "the vertex codec EXT_meshopt_compression allows")
    const out = new Uint8Array(count * stride)
    const last = source.slice(source.length - stride)
    const block = Math.min(256, Math.floor(8192 / stride) & ~15)
    let at = 1
    for (let start = 0; start < count; start += block) {
        const vertices = Math.min(block, count - start)
        const groups = Math.ceil(vertices / 16)
        for (let lane = 0; lane < stride; lane++) {
            const header = at
            at += Math.ceil(groups / 4)
            for (let group = 0; group < groups; group++) {
                const mode = (source[header + (group >> 2)] >> ((group & 3) * 2)) & 3
                const bits = [0, 2, 4, 8][mode]
                const packed = at
                at += bits * 2
                for (let n = 0; n < 16; n++) {
                    let delta = 0
                    if (mode === 3) delta = source[packed + n]
                    else if (mode) {
                        const all = (1 << bits) - 1
                        delta = (source[packed + ((n * bits) >> 3)] >> (8 - bits - ((n * bits) & 7))) & all
                        if (delta === all) delta = source[at++]
                    }
                    const vertex = group * 16 + n
                    if (vertex >= vertices) continue
                    last[lane] += delta & 1 ? ~(delta >> 1) : delta >> 1
                    out[(start + vertex) * stride + lane] = last[lane]
                }
            }
        }
    }
    return out
}

/** The least and greatest corner of a node and its children, from the bounds a .glb must give its positions. */
function boundsOf(json, node, [x, y, z] = [0, 0, 0]) {
    const [dx, dy, dz] = node.translation ?? [0, 0, 0]
    const at = [x + dx, y + dy, z + dz]
    const boxes = (node.children ?? []).map(child => boundsOf(json, json.nodes[child], at))
    if (node.mesh !== undefined) {
        const {min, max} = json.accessors[json.meshes[node.mesh].primitives[0].attributes.POSITION]
        boxes.push([min.map((value, axis) => value + at[axis]), max.map((value, axis) => value + at[axis])])
    }
    return [Math.min, Math.max].map((most, end) => [0, 1, 2].map(axis => most(...boxes.map(box => box[end][axis]))))
}

/** Every texture coordinate of a kit, as whole numbers of 1/65535. */
function* coordinates({json, binary}) {
    const views = new Map()
    for (const {attributes} of json.meshes.flatMap(mesh => mesh.primitives)) {
        const accessor = json.accessors[attributes.TEXCOORD_0]
        assert.deepEqual([accessor.componentType, accessor.normalized, accessor.type], [5123, true, "VEC2"])
        if (!views.has(accessor.bufferView)) {
            const packed = json.bufferViews[accessor.bufferView].extensions.EXT_meshopt_compression
            assert.ok(!packed.filter || packed.filter === "NONE")
            const from = packed.byteOffset ?? 0
            views.set(accessor.bufferView, {
                ...packed,
                bytes: decodeVertices(binary.subarray(from, from + packed.byteLength), packed.count, packed.byteStride)
            })
        }
        const {bytes, byteStride} = views.get(accessor.bufferView)
        const view = new DataView(bytes.buffer)
        for (let n = 0; n < accessor.count; n++) {
            const at = (accessor.byteOffset ?? 0) + n * byteStride
            yield [view.getUint16(at, true), view.getUint16(at + 2, true)]
        }
    }
}

test("index.json lists every kit there is, and all of them fit in 4 MB", () => {
    assert.deepEqual(
        kits.map(kit => kit.file).sort(),
        readdirSync(KITS)
            .filter(name => name.endsWith(".glb"))
            .sort()
    )
    assert.ok(kits.reduce((sum, kit) => sum + kit.bytes, 0) < MOST_BYTES)
})

test("NOTICES.md credits every pack a piece comes from, by its page", () => {
    const notices = readFileSync(path.join(KITS, "NOTICES.md"), "utf8")
    const {sources} = JSON.parse(readFileSync(new URL("../../build/kits/sources.json", import.meta.url), "utf8"))
    const used = new Set(kits.flatMap(kit => kit.pieces.flatMap(piece => piece.source.split(" "))))
    for (const id of used) assert.ok(notices.includes(`(${sources.find(source => source.id === id)?.page})`), id)
})

for (const kit of kits) {
    const bytes = readFileSync(path.join(KITS, kit.file))
    const glb = openGlb(bytes)
    const {json} = glb

    test(`${kit.file} is the file index.json names`, () => {
        assert.equal(bytes.length, kit.bytes)
        assert.equal(hashOf(bytes), kit.sha256)
    })

    test(`${kit.file} holds no image and nothing outside itself, and one material`, () => {
        assert.equal(json.images, undefined)
        assert.equal(json.textures, undefined)
        assert.ok(json.buffers.every(buffer => buffer.uri === undefined))
        assert.equal(json.materials.length, 1)
        assert.equal(json.materials[0].name, "palette")
        assert.ok(json.meshes.every(mesh => mesh.primitives.length === 1 && mesh.primitives[0].material === 0))
        assert.deepEqual(json.extensionsRequired.toSorted(), ["EXT_meshopt_compression", "KHR_mesh_quantization"])
    })

    test(`${kit.file} colors every corner at the middle of a palette cell`, () => {
        const near = (value, cells) => Math.abs((((value / 65535) * cells) % 1) - 0.5) < 0.001
        let count = 0
        for (const [u, v] of coordinates(glb)) {
            assert.ok(near(u, COLUMNS) && near(v, SHADES), `${u / 65535}, ${v / 65535}`)
            count++
        }
        assert.ok(count > 0)
    })

    test(`${kit.file} has the pieces of index.json, each within its limit or saying why not`, () => {
        const nodes = json.scenes[json.scene].nodes.map(at => json.nodes[at])
        const triangles = node =>
            (node.mesh === undefined ? 0 : json.accessors[json.meshes[node.mesh].primitives[0].indices].count / 3) +
            (node.children ?? []).reduce((sum, child) => sum + triangles(json.nodes[child]), 0)
        assert.deepEqual(
            nodes.map(node => node.name).filter(name => name !== "rig"),
            kit.pieces.map(piece => piece.name)
        )
        for (const piece of kit.pieces) {
            assert.equal(triangles(nodes.find(node => node.name === piece.name)), piece.triangles, piece.name)
            assert.ok(LIMITS[piece.class], piece.name)
            assert.ok(piece.triangles <= LIMITS[piece.class] || piece.why, `${piece.name}: ${piece.triangles} triangles`)
            assert.ok(piece.source && piece.size.every(metres => metres > 0 && metres < 20), piece.name)
        }
    })

    test(`${kit.file} has each piece at its size in metres, on the ground at the middle of its footprint`, () => {
        for (const {name, size, origin, min, below = 0} of kit.pieces) {
            const [low, high] = boundsOf(
                json,
                json.nodes.find(node => node.name === name)
            )
            const near = (value, wanted, what) =>
                assert.ok(Math.abs(value - wanted) < 0.002, `${name}: ${what} ${value}, not ${wanted}`)
            size.forEach((metres, axis) => near(high[axis] - low[axis], metres, "size"))
            // A module keeps its cell's origin, and a figure stands where its skeleton does.
            if (origin === "cell") min.forEach((value, axis) => near(low[axis], value, "corner"))
            else if (kit.clips) assert.ok(Math.abs(low[1]) < 0.02, `${name} stands at ${low[1]}`)
            else {
                near(low[1], -below, "ground")
                for (const axis of [0, 2]) near((low[axis] + high[axis]) / 2, 0, "middle")
            }
        }
    })

    if (kit.clips) {
        test(`${kit.file} has one skeleton for its figures, and only its clips`, () => {
            assert.equal(json.skins.length, 1)
            assert.deepEqual(
                json.animations.map(clip => clip.name),
                kit.clips.map(clip => clip.name)
            )
            for (const node of json.nodes.filter(one => one.mesh !== undefined)) assert.equal(node.skin, 0, node.name)
            for (const {name, class: kind, size} of kit.pieces) {
                assert.ok(kind.startsWith("figure") && Math.abs(size[1] - 1.7) < 0.05, `${name} stands ${size[1]} m`)
            }
        })
    }
}

test("a source is refused for another hash, a missing license text and one that is not CC0", t => {
    const root = mkdtempSync(path.join(tmpdir(), "kits-"))
    t.after(() => rmSync(root, {recursive: true}))
    const cc0 = "License: http://creativecommons.org/publicdomain/zero/1.0/\n"
    const open = (text, wanted = hashOf(text ?? "")) => {
        const source = new Source(
            {
                id: ".",
                page: "https://example.com",
                files: {"License.txt": wanted},
                license: {id: "CC0-1.0", file: "License.txt", sha256: wanted}
            },
            root
        )
        rmSync(path.join(root, "License.txt"), {force: true})
        if (text) writeFileSync(path.join(root, "License.txt"), text)
        return () => source.checkLicense()
    }
    assert.doesNotThrow(open(cc0))
    assert.throws(open(cc0, hashOf("another text")), /has SHA-256/)
    assert.throws(open(null), /put it at/)
    assert.throws(open("License: Asset License v1.0, no redistribution\n"), /not a CC0 license text/)
    assert.throws(() => new Source({id: ".", files: {}}, root).checkLicense(), /names no CC0 license text/)
})
