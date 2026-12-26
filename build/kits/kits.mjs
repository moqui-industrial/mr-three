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
// The art pipeline, run by hand: takes the pieces that pieces.json lists from the packs that sources.json lists, colors
// them by palette role, scales them to metres and writes screen/threestatic/kits/<kit>.glb and index.json.
//
//   node kits.mjs            build the kits
//   node kits.mjs --fetch    first download what is missing of the packs
//   node kits.mjs --check    build in memory and compare with the files; nothing is written
//   node kits.mjs --sheet <folder>   also draw every piece to <folder>/<kit>.png, to check colors and sizes by eye

import {existsSync, mkdirSync, readFileSync, writeFileSync} from "node:fs"
import path from "node:path"
import {fileURLToPath} from "node:url"
import {buildFigures} from "./figures.mjs"
import {boundsOf, cut, join, partsOf, placing, readDocument, transform, weld} from "./geometry.mjs"
import {box, paint, readTable} from "./roles.mjs"
import {kitSheet} from "./sheet.mjs"
import {sha256, Source} from "./sources.mjs"
import {KitWriter} from "./write.mjs"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const COMPONENT = path.join(HERE, "../..")
const KITS = path.join(COMPONENT, "screen/threestatic/kits")
/** The packs stay out of git, in the framework's target directory. */
const ART = path.join(COMPONENT, "../../../../target/three-art")

/** Most triangles a piece of each class may have (impl-initial 6.2). An entry over it says `why`. */
const LIMITS = {house: 2500, figure: 6000, "figure-far": 1500, prop: 500}

const readJson = file => JSON.parse(readFileSync(path.join(HERE, file), "utf8"))
const round = value => Math.round(value * 1000) / 1000

/** What a piece's entry is made from: sources by id, opened packs and role tables, each read once. */
class Shop {
    constructor(sources, panes) {
        this.sources = new Map(sources.map(entry => [entry.id, new Source(entry, ART)]))
        this.panes = panes
        this.documents = new Map()
        this.tables = new Map()
    }

    source(id) {
        const source = this.sources.get(id)
        if (!source) throw new Error(`sources.json has no source ${id}`)
        return source
    }

    async document(id, file) {
        const key = `${id} ${file}`
        const source = this.source(id)
        if (!this.documents.has(key)) this.documents.set(key, await readDocument(source, (source.entry.base ?? "") + file))
        return this.documents.get(key)
    }

    table(name) {
        if (!this.tables.has(name)) this.tables.set(name, readTable(path.join(HERE, "roles"), name))
        return this.tables.get(name)
    }

    /** The colored parts of one file, in the pack's own units, placed as an assembly asks. */
    async parts(id, entry) {
        const document = await this.document(id, entry.file)
        const table = this.table(entry.roles ?? this.source(id).entry.roles)
        const parts = partsOf(document, entry).map(part => paint(entry.cut ? cut(part, entry.cut) : part, table, entry))
        if (this.panes[entry.file]) parts.push(box(this.panes[entry.file], "glass-1"))
        return parts.map(part => transform(part, placing(entry)))
    }
}

/**
 * One piece: its file, or the `parts` it is put together from, scaled to metres and stood on the ground at the middle
 * of its footprint. `ground: "source"` keeps the pack's own ground, for a wheel that hangs below it. `origin: "cell"`
 * keeps the pack's own origin, for modules that meet on a grid. A `moving` part becomes a child node that turns about
 * its middle.
 */
async function buildPiece(shop, piece, writer) {
    const source = shop.source(piece.source)
    const scale = piece.scale ?? source.entry.scale
    const placed = placing({scale, turn: piece.turn})
    const still = []
    const moving = []
    for (const entry of piece.parts ?? [
        {file: piece.file, nodes: piece.nodes, recolor: piece.recolor, islands: piece.islands, cut: piece.cut}
    ]) {
        const parts = await shop.parts(entry.source ?? piece.source, {
            ...entry,
            skip: piece.moving ? [piece.moving.node] : [],
            recolor: {...piece.recolor, ...entry.recolor}
        })
        still.push(...parts.map(part => transform(part, placed)))
    }
    if (piece.moving) {
        const {node, recolor} = piece.moving
        moving.push(
            ...(await shop.parts(piece.source, {file: piece.file, nodes: [node], recolor})).map(part => transform(part, placed))
        )
    }
    const {min, max} = boundsOf([...still, ...moving])
    const middle = [(min[0] + max[0]) / 2, piece.ground === "source" ? 0 : min[1], (min[2] + max[2]) / 2]
    const shift = placing({at: piece.origin === "cell" ? [0, 0, 0] : middle.map(value => -value)})
    const node = writer.document.createNode(piece.name)
    writer.scene.addChild(node)
    let triangles = 0
    if (still.length) {
        const part = weld(transform(join(still), shift))
        node.setMesh(writer.mesh(piece.name, part))
        triangles += part.index.length / 3
    }
    const entry = {}
    if (moving.length) {
        const wheel = transform(join(moving), shift)
        const box = boundsOf([wheel])
        const hub = box.min.map((value, axis) => round((value + box.max[axis]) / 2))
        const part = weld(transform(wheel, placing({at: hub.map(value => -value)})))
        const name = `${piece.name}-${piece.moving.name}`
        node.addChild(writer.document.createNode(name).setTranslation(hub).setMesh(writer.mesh(name, part)))
        triangles += part.index.length / 3
        entry.moving = {node: name, axis: piece.moving.axis, at: hub}
    }
    if (piece.origin) Object.assign(entry, {origin: piece.origin, min: min.map(round)})
    if (piece.ground === "source") entry.below = round(-min[1])
    const sources = [...new Set([piece.source, ...(piece.parts ?? []).map(part => part.source ?? piece.source)])]
    return {
        name: piece.name,
        class: piece.class,
        triangles,
        size: max.map((value, axis) => round(value - min[axis])),
        source: sources.join(" "),
        ...entry
    }
}

function checkLimit(piece, made) {
    const limit = LIMITS[made.class]
    if (!limit) throw new Error(`${made.name}: no class ${made.class}`)
    if (made.triangles <= limit) {
        if (piece.why) throw new Error(`${made.name}: ${made.triangles} triangles is within the limit, so drop its why`)
        return made
    }
    if (!piece.why) throw new Error(`${made.name}: ${made.triangles} triangles, over ${limit} for a ${made.class}, and no why`)
    return {...made, why: piece.why}
}

async function build({fetch: fetching, sheets}) {
    const list = readJson("pieces.json")
    const shop = new Shop(readJson("sources.json").sources, list.panes)
    for (const source of shop.sources.values()) {
        if (fetching) await source.fetch()
        source.checkLicense()
    }
    const files = new Map()
    const kits = []
    for (const kit of list.kits) {
        const writer = new KitWriter(kit.name)
        const pieces = []
        const more = {}
        if (kit.figures) {
            const figures = await buildFigures(shop, kit, writer)
            kit.figures.forEach((figure, at) => pieces.push(checkLimit(figure, figures.pieces[at])))
            more.clips = figures.clips
        } else {
            for (const piece of kit.pieces) pieces.push(checkLimit(piece, await buildPiece(shop, piece, writer)))
        }
        const bytes = await writer.bytes()
        const file = `${kit.name}.glb`
        files.set(file, bytes)
        kits.push({name: kit.name, file, sha256: sha256(bytes), bytes: bytes.length, ...more, pieces})
        const triangles = pieces.reduce((sum, piece) => sum + piece.triangles, 0)
        console.log(`${file}: ${pieces.length} pieces, ${triangles} triangles, ${bytes.length} bytes`)
        if (sheets) {
            mkdirSync(sheets, {recursive: true})
            for (const [name, png] of await kitSheet(kit.name, bytes, path.join(KITS, "palette.json")))
                writeFileSync(path.join(sheets, name), png)
        }
    }
    files.set("index.json", Buffer.from(`${JSON.stringify({version: 1, kits}, null, 2)}\n`))
    return files
}

const options = process.argv.slice(2)
const sheetAt = options.indexOf("--sheet")
const sheets = sheetAt >= 0 ? options.splice(sheetAt, 2)[1] : null
const unknown = options.filter(option => option !== "--fetch" && option !== "--check")
if (unknown.length || (sheetAt >= 0 && !sheets)) {
    console.error("usage: node kits.mjs [--fetch] [--check] [--sheet <folder>]")
    process.exit(2)
}
try {
    const files = await build({fetch: options.includes("--fetch"), sheets})
    const total = [...files.values()].reduce((sum, bytes) => sum + bytes.length, 0)
    if (options.includes("--check")) {
        const differ = [...files]
            .filter(([name, bytes]) => {
                const file = path.join(KITS, name)
                return !existsSync(file) || !readFileSync(file).equals(bytes)
            })
            .map(([name]) => name)
        if (differ.length) throw new Error(`not what the sources give: ${differ.join(", ")}`)
        console.log(`the ${files.size} files are what the sources give, ${total} bytes`)
    } else {
        for (const [name, bytes] of files) writeFileSync(path.join(KITS, name), bytes)
        console.log(`wrote ${files.size} files, ${total} bytes`)
    }
} catch (error) {
    console.error(`kits: ${error.message}`)
    process.exit(1)
}
