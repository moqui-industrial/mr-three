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
import {boundsOf, join, partsOf, placing, readDocument, transform, weld} from "./geometry.mjs"
import {paint, readTable} from "./roles.mjs"
import {kitSheet} from "./sheet.mjs"
import {sha256, Source} from "./sources.mjs"
import {KitWriter} from "./write.mjs"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const COMPONENT = path.join(HERE, "../..")
const KITS = path.join(COMPONENT, "screen/threestatic/kits")
/** The packs stay out of git, in the framework's target directory. */
const ART = path.join(COMPONENT, "../../../../target/three-art")

/** Most triangles a piece of each class may have (impl-initial 6.2). An entry over it says `why`. */
const LIMITS = {figure: 6000, "figure-far": 1500, prop: 500}

const readJson = file => JSON.parse(readFileSync(path.join(HERE, file), "utf8"))
const round = value => Math.round(value * 1000) / 1000

/** What a piece's entry is made from: sources by id, opened packs and role tables, each read once. */
class Shop {
    constructor(sources) {
        this.sources = new Map(sources.map(entry => [entry.id, new Source(entry, ART)]))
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
        return partsOf(document, entry).map(part => transform(paint(part, table, entry), placing(entry)))
    }
}

/**
 * One piece: its file, or the `parts` it is put together from, scaled to metres and stood on the ground at the middle
 * of its footprint.
 */
async function buildPiece(shop, piece, writer) {
    const scale = piece.scale ?? shop.source(piece.source).entry.scale
    if (!scale) throw new Error(`${piece.name}: ${piece.source} has no scale for all its files, so the piece needs its own`)
    const placed = placing({scale, turn: piece.turn})
    const parts = []
    for (const entry of piece.parts ?? [{file: piece.file, islands: piece.islands}]) {
        const recolor = {...piece.recolor, ...entry.recolor}
        for (const part of await shop.parts(entry.source ?? piece.source, {...entry, recolor}))
            parts.push(transform(part, placed))
    }
    const {min, max} = boundsOf(parts)
    const middle = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2]
    const part = weld(transform(join(parts), placing({at: middle.map(value => -value)})))
    writer.scene.addChild(writer.document.createNode(piece.name).setMesh(writer.mesh(piece.name, part)))
    return {
        name: piece.name,
        class: piece.class,
        triangles: part.index.length / 3,
        size: max.map((value, axis) => round(value - min[axis])),
        source: [...new Set([piece.source, ...(piece.parts ?? []).map(from => from.source ?? piece.source)])].join(" ")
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
    const shop = new Shop(readJson("sources.json").sources)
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
