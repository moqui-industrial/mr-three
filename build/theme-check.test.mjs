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
// That build/theme-check.mjs names what the server refuses of a look's file, which its own rules for what is built do not see:
//     node --test build/theme-check.test.mjs
import assert from "node:assert/strict"
import {mkdirSync, mkdtempSync, rmSync, writeFileSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {test} from "node:test"
import {checkPack} from "./theme-check.mjs"

const GOOD = {theme: "slate", title: "Slate", api: 1, fits: ["millrace"], roles: {limewash: "#EEF3F8"}}

test("what the server leaves a look out for is named, and a look that it stands on is laid below it", async t => {
    const root = mkdtempSync(join(tmpdir(), "looks-"))
    t.after(() => rmSync(root, {recursive: true}))
    const mod = join(root, "yard/mod/yard"),
        put = (path, value) => {
            mkdirSync(join(mod, path, ".."), {recursive: true})
            writeFileSync(join(mod, path), JSON.stringify(value))
        }
    put("mod.json", {mod: "yard", title: "Yard", api: 1, world: "millrace", app: "yardApp", static: "/yardstatic", houses: [{id: "yard-house", title: "Yard house", meeting: "Table", district: "guild", emblem: "saw"}]}) // prettier-ignore
    mkdirSync(join(root, "yard/screen/yardstatic"), {recursive: true})
    writeFileSync(join(root, "yard/screen/yardstatic.xml"), "<screen/>")
    const told = async (more, id = "slate") => {
        put(`theme/${id}/theme.json`, {...GOOD, ...more})
        const {problems, notes} = await checkPack(join(mod, "theme", id))
        return [...problems.map(({rule, text}) => `${rule}: ${text}`), ...notes]
    }
    assert.deepEqual(await told({}), [])
    assert.deepEqual(await told({buildings: {repair: {roof: "hip"}}}), [])
    for (const [more, wanted] of [
        [{colours: {}}, /^file: colours: there is no such field/],
        [{theme: "other"}, /^file: theme: it is other, and its directory is slate/],
        [{title: undefined}, /^file: title: /],
        [{settings: {accent: {type: "color", title: "Accent"}}}, /^file: settings\.accent\.default/],
        [{buildings: {yardhouse: {roof: "hip"}}}, /^file: buildings/],
        [{words: {"Others: ${count}": "Folk: ${1 + 1}"}}, /^file: words/],
        [{mods: {yard: {wrods: {}}}}, /^file: mods: /],
        [{mods: {yard: {words: {"Yard house": "Repair shed"}}}}, /^data: Repair shed and Yard house are both called Repair shed/],
        [{mods: {yard: {buildings: {"yard-house": {roof: "nosuch"}}}}}, /^data: /],
        [{mods: {other: {words: {Barn: "Shed"}}}}, /^mods: what it says of other/],
        [{extends: "nothing"}, /^extends: nothing is no look of this mod/]
    ])
        assert.match((await told(more))[0] || "ok", wanted)
    // a look that is left out takes with it what stands on it
    for (const [more, wanted] of [
        [{colours: {}}, /^file: colours/],
        [{fits: ["other"]}, /^file: fits: it is not for millrace/]
    ]) {
        await told({theme: "low", ...more}, "low")
        assert.match((await told({extends: "low"}))[0] || "ok", wanted)
    }
    // what is wrong below is wrong in what stands on it
    await told({theme: "low", chrome: {"--m-town-paper": "#FFFFFF", "--m-town-ink": "#EEEEEE"}}, "low")
    assert.match((await told({extends: "low"}))[0], /^data: ink on paper has a contrast/)
    // a module gets the settings as nobody has set them
    writeFileSync(
        join(root, "yard/screen/yardstatic/look.mjs"),
        `export default ({settings: {high}}) => {
        if (high !== 0.7) throw new Error("high is " + high)
        return {}
    }`
    )
    const set = {settings: {high: {type: "number", title: "High", default: 0.7}}, modules: {town: "look.mjs"}}
    assert.deepEqual(await told(set), [])
    assert.match((await told({...set, settings: {}}))[0] || "ok", /high is undefined/)
})
