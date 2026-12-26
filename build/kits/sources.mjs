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
// Source packs: what sources.json lists, fetched into target/three-art/<id>/, checked by SHA-256, and refused without a
// CC0 license text. A pack's files are read as data only; nothing in one is ever run.

import {createHash} from "node:crypto"
import {existsSync, mkdirSync, readFileSync, writeFileSync} from "node:fs"
import path from "node:path"
import {inflateRawSync} from "node:zlib"

export const sha256 = bytes => createHash("sha256").update(bytes).digest("hex")

/** What a license text must say to count as CC0: the deed's address. A creator's name is no proof (impl-initial C6). */
const CC0_TEXT = /creativecommons\.org\/publicdomain\/zero\/1\.0/i

/**
 * The names and contents of a zip's files, inflated on demand and kept in memory, so no entry's path reaches the disk.
 */
export function openZip(bytes) {
    let end = bytes.length - 22
    while (end >= 0 && bytes.readUInt32LE(end) !== 0x06054b50) end--
    if (end < 0) throw new Error("not a zip file")
    const entries = new Map()
    let at = bytes.readUInt32LE(end + 16)
    for (let left = bytes.readUInt16LE(end + 10); left > 0; left--) {
        if (bytes.readUInt32LE(at) !== 0x02014b50) throw new Error("the zip's directory is damaged")
        const nameLength = bytes.readUInt16LE(at + 28)
        entries.set(bytes.toString("utf8", at + 46, at + 46 + nameLength), {
            method: bytes.readUInt16LE(at + 10),
            packed: bytes.readUInt32LE(at + 20),
            size: bytes.readUInt32LE(at + 24),
            header: bytes.readUInt32LE(at + 42)
        })
        at += 46 + nameLength + bytes.readUInt16LE(at + 30) + bytes.readUInt16LE(at + 32)
    }
    return {
        names: [...entries.keys()],
        read(name) {
            const entry = entries.get(name)
            if (!entry) throw new Error(`the zip has no file ${name}`)
            const start = entry.header + 30 + bytes.readUInt16LE(entry.header + 26) + bytes.readUInt16LE(entry.header + 28)
            const packed = bytes.subarray(start, start + entry.packed)
            if (entry.method === 0) return Buffer.from(packed)
            if (entry.method !== 8) throw new Error(`${name}: zip method ${entry.method} is not read here`)
            return inflateRawSync(packed, {maxOutputLength: Math.max(1, entry.size)})
        }
    }
}

/**
 * One source of sources.json, kept in <root>/<id>/. `files` maps each file, by its path in the pack, to its SHA-256. A
 * source with an `archive` has that one file and reads the pack's files from inside it. A source without a `url` is
 * local: a person puts its file in the folder, for packs that have no plain address to fetch.
 */
export class Source {
    constructor(entry, root) {
        this.entry = entry
        this.id = entry.id
        this.dir = path.join(root, entry.id)
        this.checked = new Map()
    }

    /** Downloads what is missing. A file whose hash is not the recorded one is not written. */
    async fetch(log = console.log) {
        for (const [file, wanted] of Object.entries(this.entry.files)) {
            const to = path.join(this.dir, file)
            if (existsSync(to)) continue
            if (!this.entry.url) throw new Error(this.#missing(file))
            const url = this.entry.url + file.split("/").map(encodeURIComponent).join("/")
            const answer = await fetch(url, {headers: {"user-agent": "kits-pipeline/1.0"}})
            if (!answer.ok) throw new Error(`${this.id}: ${url} answered ${answer.status}`)
            const bytes = Buffer.from(await answer.arrayBuffer())
            this.#match(file, bytes, wanted)
            mkdirSync(path.dirname(to), {recursive: true})
            writeFileSync(to, bytes)
            log(`fetched ${this.id} ${file}, ${bytes.length} bytes`)
        }
    }

    #missing(file) {
        const to = path.join(this.dir, file)
        return this.entry.url
            ? `${this.id}: ${to} is missing, run node kits.mjs --fetch`
            : `${this.id}: get ${file} from ${this.entry.page} and put it at ${to}`
    }

    #match(file, bytes, wanted) {
        const got = sha256(bytes)
        if (got !== wanted) throw new Error(`${this.id}: ${file} has SHA-256 ${got}, sources.json says ${wanted}`)
    }

    #file(file) {
        if (!this.checked.has(file)) {
            const wanted = this.entry.files[file]
            if (!wanted) throw new Error(`${this.id}: ${file} is not listed in sources.json`)
            const from = path.join(this.dir, file)
            if (!existsSync(from)) throw new Error(this.#missing(file))
            const bytes = readFileSync(from)
            this.#match(file, bytes, wanted)
            this.checked.set(file, bytes)
        }
        return this.checked.get(file)
    }

    /** The bytes of one of the pack's files, its hash checked: a listed file, or a file inside the listed archive. */
    read(file) {
        if (!this.entry.archive) return this.#file(file)
        this.zip ??= openZip(this.#file(this.entry.archive))
        return this.zip.read(file)
    }

    /** Refuses the source unless its own license text is there, is the one that was read, and is CC0. */
    checkLicense() {
        const {id, file, sha256: wanted} = this.entry.license ?? {}
        if (id !== "CC0-1.0" || !file || !wanted) throw new Error(`${this.id}: sources.json names no CC0 license text`)
        const text = this.read(file)
        this.#match(file, text, wanted)
        if (!CC0_TEXT.test(text.toString("utf8"))) throw new Error(`${this.id}: ${file} is not a CC0 license text`)
    }
}
