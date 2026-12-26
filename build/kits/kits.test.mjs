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
// The pipeline's own rules, run by hand with it: node --test kits.test.mjs. It needs no npm package, no network and no pack.
// What the finished kits must keep is checked by test/client/VillageKits.spec.js.

import assert from "node:assert/strict"
import {mkdtempSync, rmSync, writeFileSync} from "node:fs"
import {tmpdir} from "node:os"
import path from "node:path"
import {test} from "node:test"
import {sha256, Source} from "./sources.mjs"

test("a source is refused for another hash, a missing license text and one that is not CC0", t => {
    const root = mkdtempSync(path.join(tmpdir(), "kits-"))
    t.after(() => rmSync(root, {recursive: true}))
    const cc0 = "License: http://creativecommons.org/publicdomain/zero/1.0/\n"
    const open = (text, wanted = sha256(text ?? "")) => {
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
    assert.throws(open(cc0, sha256("another text")), /has SHA-256/)
    assert.throws(open(null), /put it at/)
    assert.throws(open("License: Asset License v1.0, no redistribution\n"), /not a CC0 license text/)
    assert.throws(() => new Source({id: ".", files: {}}, root).checkLicense(), /names no CC0 license text/)
})
