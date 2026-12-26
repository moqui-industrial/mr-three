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
// Contact sheets: draws pieces side by side to a PNG with a small software rasterizer, so a role table and a scale can
// be checked by eye without a browser. Used by kits.mjs --sheet.

import {readFileSync} from "node:fs"
import {PNG} from "pngjs"
import {COLUMNS, paletteBytes, SHADES} from "../../screen/threestatic/js/pure/palette.mjs"
import {posed} from "./figures.mjs"
import {boundsOf, colorAt, partsOf} from "./geometry.mjs"
import {kitIO} from "./write.mjs"

/** A 3 by 5 dot font for the names, one number of three bits a row, top row first. */
const FONT = {
    a: "25755",
    b: "65656",
    c: "34443",
    d: "65556",
    e: "74647",
    f: "74644",
    g: "34553",
    h: "55755",
    i: "72227",
    j: "11152",
    k: "55655",
    l: "44447",
    m: "57755",
    n: "65555",
    o: "25552",
    p: "65644",
    q: "25573",
    r: "65655",
    s: "34216",
    t: "72222",
    u: "55557",
    v: "55552",
    w: "55775",
    x: "55255",
    y: "55222",
    z: "71247",
    0: "75557",
    1: "26227",
    2: "61247",
    3: "61216",
    4: "55711",
    5: "74616",
    6: "34757",
    7: "71222",
    8: "75757",
    9: "75716",
    "-": "00700",
    ".": "00002",
    _: "00007",
    ",": "00024"
}

function write(canvas, text, left, top, size = 2) {
    ;[...text.toLowerCase()].forEach((letter, column) => {
        ;[...(FONT[letter] ?? "00000")].forEach((bits, row) => {
            for (let dot = 0; dot < 3; dot++) {
                if (!(Number(bits) & (4 >> dot))) continue
                for (let i = 0; i < size * size; i++) {
                    canvas.set(
                        left + (column * 4 + dot) * size + (i % size),
                        top + row * size + Math.floor(i / size),
                        [30, 30, 30]
                    )
                }
            }
        })
    })
}

/** The palette's color at a coordinate, blended between cells as a linear filter does. */
export function paletteAt({image: {width, height, data}}, u, v) {
    const [x, y] = [Math.max(0, Math.min(width - 1, u * width - 0.5)), Math.max(0, Math.min(height - 1, v * height - 0.5))]
    const [x0, y0] = [Math.floor(x), Math.floor(y)]
    const cell = (column, row, n) => data[(Math.min(height - 1, row) * width + Math.min(width - 1, column)) * 4 + n]
    return [0, 1, 2].map(
        n =>
            (cell(x0, y0, n) * (1 - x + x0) + cell(x0 + 1, y0, n) * (x - x0)) * (1 - y + y0) +
            (cell(x0, y0 + 1, n) * (1 - x + x0) + cell(x0 + 1, y0 + 1, n) * (x - x0)) * (y - y0)
    )
}

/** Draws one item, at twice the size and averaged down, into a square of the canvas. */
function draw(canvas, item, left, top, cell, {yaw, pitch, span, texel, behind}) {
    const [size, turn, tilt] = [cell * 2, (yaw * Math.PI) / 180, (pitch * Math.PI) / 180]
    const [cy, sy, cp, sp] = [Math.cos(turn), Math.sin(turn), Math.cos(tilt), Math.sin(tilt)]
    const view = ([x, y, z]) => {
        const [right, back] = [x * cy - z * sy, x * sy + z * cy]
        return [right, y * cp - back * sp, y * sp + back * cp]
    }
    const {min, max} = boundsOf(item.parts)
    const middle = view(min.map((value, axis) => (value + max[axis]) / 2))
    const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(n =>
        view([n & 1 ? max[0] : min[0], n & 2 ? max[1] : min[1], n & 4 ? max[2] : min[2]])
    )
    const reach = span
        ? span / 2
        : Math.max(...corners.flatMap(c => [Math.abs(c[0] - middle[0]), Math.abs(c[1] - middle[1])])) * 1.06
    const scale = size / 2 / reach
    const depth = new Float32Array(size * size).fill(-Infinity)
    const color = new Float32Array(size * size * 3).fill(232)
    const light = [0.45, 0.75, 0.5]
    for (const part of item.parts) {
        for (let at = 0; at < part.index.length; at += 3) {
            const corner = [0, 1, 2].map(n => {
                const v = part.index[at + n]
                const p = view(part.position.subarray(v * 3, v * 3 + 3))
                return {
                    x: (p[0] - middle[0]) * scale + size / 2,
                    y: size / 2 - (p[1] - middle[1]) * scale,
                    z: p[2],
                    v
                }
            })
            const [a, b, c] = corner
            const area = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)
            // Seen from behind it is not drawn, as the renderer does, or drawn in the color `behind` to find open
            // meshes.
            if (area === 0 || (area > 0 && !behind)) continue
            const [x0, x1] = [
                Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))),
                Math.min(size - 1, Math.ceil(Math.max(a.x, b.x, c.x)))
            ]
            const [y0, y1] = [
                Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))),
                Math.min(size - 1, Math.ceil(Math.max(a.y, b.y, c.y)))
            ]
            for (let y = y0; y <= y1; y++) {
                for (let x = x0; x <= x1; x++) {
                    const [px, py] = [x + 0.5, y + 0.5]
                    const wb = ((px - a.x) * (c.y - a.y) - (c.x - a.x) * (py - a.y)) / area
                    const wc = ((b.x - a.x) * (py - a.y) - (px - a.x) * (b.y - a.y)) / area
                    const wa = 1 - wb - wc
                    if (wa < 0 || wb < 0 || wc < 0) continue
                    const [z, to] = [wa * a.z + wb * b.z + wc * c.z, y * size + x]
                    if (z <= depth[to]) continue
                    depth[to] = z
                    const mix = (values, width, n) =>
                        wa * values[a.v * width + n] + wb * values[b.v * width + n] + wc * values[c.v * width + n]
                    const facing = light.reduce((sum, value, n) => sum + value * mix(part.normal, 3, n), 0)
                    const shade = 0.62 + 0.42 * Math.max(0, facing)
                    const rgb = area > 0 ? behind : (texel ?? colorAt)(part, mix(part.uv, 2, 0), mix(part.uv, 2, 1))
                    for (let n = 0; n < 3; n++) color[to * 3 + n] = Math.min(255, rgb[n] * shade)
                }
            }
        }
    }
    for (let y = 0; y < cell; y++) {
        for (let x = 0; x < cell; x++) {
            const from = [
                y * 2 * size + x * 2,
                y * 2 * size + x * 2 + 1,
                (y * 2 + 1) * size + x * 2,
                (y * 2 + 1) * size + x * 2 + 1
            ]
            canvas.set(
                left + x,
                top + y,
                [0, 1, 2].map(n => from.reduce((sum, i) => sum + color[i * 3 + n], 0) / 4)
            )
        }
    }
}

/** A PNG of items [{ name, note?, parts }] in rows. `span` draws all at one scale, that many units across a cell. */
export function sheet(items, {columns = 4, cell = 320, yaw = 30, pitch = 25, span, texel, behind} = {}) {
    const rows = Math.ceil(items.length / columns)
    const [width, height] = [Math.min(columns, items.length) * (cell + 6), rows * (cell + 32)]
    const png = new PNG({width, height})
    png.data.fill(255)
    const canvas = {
        set(x, y, rgb) {
            if (x < 0 || y < 0 || x >= width || y >= height) return
            png.data.set([...rgb.map(value => Math.round(value)), 255], (y * width + x) * 4)
        }
    }
    items.forEach((item, i) => {
        const [left, top] = [(i % columns) * (cell + 6), Math.floor(i / columns) * (cell + 32)]
        write(canvas, item.name, left + 4, top + 3)
        if (item.note) write(canvas, item.note, left + 4, top + 16)
        draw(canvas, item, left, top + 29, cell, {yaw: item.yaw ?? yaw, pitch, span, texel, behind})
    })
    return PNG.sync.write(png)
}

/**
 * The pictures of a finished kit, read back from its .glb and colored by palette.json as the engine does: [file, png]
 * of every piece fitted to its square, of all at one scale, and of each figure in its clips.
 */
export async function kitSheet(name, bytes, paletteFile) {
    const image = {
        width: COLUMNS,
        height: SHADES,
        data: paletteBytes(JSON.parse(readFileSync(paletteFile, "utf8")).roles)
    }
    const document = await kitIO().readBinary(bytes)
    const top = document.getRoot().getDefaultScene().listChildren()
    const parts = partsOf(document).map(part => ({...part, image}))
    const under = (node, root) => node === root || (node && under(node.getParentNode(), root))
    const items = top
        .map(node => ({node, name: node.getName(), parts: parts.filter(part => under(part.node, node))}))
        .filter(item => item.parts.length)
    for (const item of items) {
        const {min, max} = boundsOf(item.parts)
        const triangles = item.parts.reduce((sum, part) => sum + part.index.length / 3, 0)
        item.note = `${triangles} ${max.map((value, axis) => (value - min[axis]).toFixed(2)).join(" ")}`
    }
    const clips = document.getRoot().listAnimations()
    if (!clips.length) {
        return [
            [`${name}.png`, sheet(items, {columns: 5, texel: paletteAt})],
            [`${name}-back.png`, sheet(items, {columns: 5, yaw: 210, texel: paletteAt, behind: [255, 0, 255]})]
        ]
    }
    const poses = items.flatMap(item => [
        item,
        ...clips.flatMap(clip => {
            const end = Math.max(...clip.listSamplers().map(sampler => sampler.getInput().getMax([])[0]))
            return [0.25, 0.5].map(share => ({
                name: `${item.name} ${clip.getName()}`,
                note: `${(end * share).toFixed(2)} of ${end.toFixed(2)} s`,
                parts: posed(clip, end * share, item.parts)
            }))
        })
    ])
    return [
        [`${name}.png`, sheet(poses, {columns: 9, cell: 200, yaw: -25, pitch: 12, texel: paletteAt})],
        [
            `${name}-back.png`,
            sheet(
                items.flatMap(item => [item, {...item, yaw: 205}]),
                {columns: 4, cell: 420, yaw: -20, pitch: 10, texel: paletteAt, behind: [255, 0, 255]}
            )
        ]
    ]
}
