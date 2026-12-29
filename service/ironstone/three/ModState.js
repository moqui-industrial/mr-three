/*
This software is in the public domain under CC0 1.0 Universal plus a
Grant of Patent License.

To the extent possible under law, the author(s) have dedicated all
copyright and related and neighboring rights to this software to the
public domain worldwide. This software is distributed without any
warranty.

You should have received a copy of the CC0 Public Domain Dedication
along with this software (see the LICENSE.md file). If not, see
<http://creativecommons.org/publicdomain/zero/1.0/>.
*/
// What a mod remembers without an entity of its own (ironstone.three.WorldModState): a small value by a key, for one person ("user"), for who has the app of
// a space ("space", its own house, where its mod.json asks for that) or for everybody who has the mod ("world", which an administrator of the village
// writes). Whose it is is asked of the server each time, to read and to write. Where the mod is off, is not there or is not for the person, there is
// nothing to read and nothing can be written, in the same words each time.

// hemp: mr-three:outline/TownWalk
const {find, checkedCall: call} = ec.resource.script("component://framework/service/org/moqui/ScriptLib.js"),
    {mayEnter} = ec.resource.script("component://mr-three/script/Entry.js"),
    mods = ec.resource.script("component://mr-three/script/Mods.js")
const STATE = "ironstone.three.WorldModState",
    ADMIN = "THREE_WORLD_ADMIN",
    KEY = /^[A-Za-z][\w.-]{0,39}$/
/** The most characters of a value, and values of a scope. */
const LONG = 4000,
    MOST = 50
const L = text => ec.l10n.localize(text)
const refuse = (text, values) => {
    ec.message.addError(ec.resource.expand(L(text), "", values || {}))
    return null
}

/** The rows of a scope as a condition, or null where it is not for the user to read, or with isWrite to write. */
function scopeOf({worldId, modId, scope, space}, isWrite = false) {
    if (!mayEnter()) return null
    const mod = mods.chosenOf(mods.enabled(worldId)).find(({id}) => id === modId)
    if (!mod) return null
    const {houses: [house] = [], state} = mod.manifest,
        // where the script names none it is the house of its mod, wherever the person is
        at = space || house?.id,
        told = ec.resource.script("component://mr-three/script/Town.js").told()
    if (!told.hasMod(modId)) return null
    const [scopeEnumId, scopeId] =
        scope === "user"
            ? ["WmsUser", ec.user.userId]
            : scope === "space" && state?.space === "app" && house && at === house.id && told.isOpen(at)
              ? ["WmsSpace", at]
              : scope === "world" && (!isWrite || ec.user.hasPermission(ADMIN))
                ? ["WmsWorld", worldId]
                : []
    return scopeId ? {worldId, modId, scopeEnumId, scopeId} : null
}

/** What is kept there by its keys, or by one of them: {key: value}. */
function read({key, ...asked}) {
    const of = scopeOf(asked)
    if (!of || (key && !KEY.test(key))) return {}
    const rows = find(STATE).condition(key ? {...of, stateKey: key} : of).orderBy("stateKey").limit(MOST).list() // prettier-ignore
    return Object.fromEntries(
        Array.from(rows).flatMap(({stateKey, stateValue}) => {
            try {
                return [[stateKey, JSON.parse(stateValue)]]
            } catch (error) {
                ec.logger.error(`What the mod ${of.modId} keeps by ${stateKey} was not read: ${error.message}`)
                return []
            }
        })
    )
}

/** Keeps a value, given as JSON; none, or null, takes it out. */
function write({key, value, ...asked}) {
    const of = scopeOf(asked, true),
        text = value == null || value === "" ? "null" : String(value)
    if (!of) return refuse("That cannot be kept")
    if (!KEY.test(key || "")) return refuse("A key is letters, digits, points and dashes, 40 at the most")
    if (text.length > LONG) return refuse("That is longer than ${count} characters", {count: LONG})
    let made = null
    try {
        made = JSON.parse(text)
    } catch (error) {
        return refuse("A value is given as JSON")
    }
    const row = {...of, stateKey: key},
        isThere = !!find(STATE).condition(row).one()
    if (made === null) return isThere ? call(`delete#${STATE}`, row) : null
    if (!isThere && find(STATE).condition(of).count() >= MOST)
        return refuse("The mod keeps ${count} values there already, which is all it may", {count: MOST})
    return call(`${isThere ? "update" : "create"}#${STATE}`, {...row, stateValue: text})
}

;({read, write})
