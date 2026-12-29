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
// What a theme pack brings (mod/<mod>/theme/<id>/theme.json and its modules) as the registry has it (theme.mjs). What is wrong in one is named and left
// out, and the rest holds: a page never fails over a color. js/theme-load.mjs loads it, theme-check.mjs says what is wrong with it as a whole.
//
//   roles       {role: "#RRGGBB"}                 the colors of the town (rolesOf of plan.mjs)
//   light       {"day": {sky: ...}, ...}          "day" and "dark" are the town's; "room/day", "cloud/dark" those of the rooms and what lies around them
//   buildings   {id of a house or "*": {...}}     parameters of the ordinary house (house.mjs); one that names a roof is built as such whatever it was
//   trades      {trade or "*": {...}}             the style of the rooms (trade-styles.mjs)
//   cues        {name: [part, ...]}               the sounds (cues.mjs)
//   settings    {name: value}                     what is set of it, for its modules (helpersOf)
//   words, chrome                                 the server's and the page's
//
// A module answers more slots, those of theme.mjs. It imports nothing, so that no second copy of the engine is loaded:
//   export default ({meshOf, base, ...}) => ({building: {house: (house, how) => ...}, object: {bench: (object, town) => ...}})
import {isCue} from "./cues.mjs"
import * as fitting from "./fitting.mjs"
import * as house from "./house.mjs"
import * as marks from "./marks.mjs"
import * as mesh from "./mesh.mjs"
import * as palette from "./palette.mjs"
import * as parts from "./parts.mjs"
import * as roof from "./roof.mjs"
import {doorOf} from "./scenery.mjs"
import {readStyle} from "./trade-styles.mjs"

const isMap = value => !!value && typeof value === "object" && !Array.isArray(value)
const isColor = value => /^#[0-9a-f]{6}$/i.test(value)
const isAmount = (value, most) => Number.isFinite(value) && value >= 0 && value <= most
/** What a light says, and how strong it may be: what is brighter hides all else. */
const LIGHT = {all: 4, strength: 6, glow: 2, lamps: 60}
const COLORS = ["sky", "ground", "sun", "haze", "around", "window"]
/** The slots a module may bring. The states, the seal, the late tag and the marks of the paths have none. */
export const TOWN_SLOTS = ["building", "front", "object", "caster", "standing", "shade", "ground", "emblem"],
    ROOM_SLOTS = ["fitting", "look", "cast", "motion", "shell", "piece", "outside"],
    BOTH = ["plan", "light", "cue", "trade", "hat", "body"]

/** The data of a pack as slots, without what is wrong in it: {slots, faults: [{id, text}]}. */
export function readPack(data) {
    const faults = [],
        say = (id, text) => faults.push({id, text}),
        of = name => {
            if (data[name] === undefined) return {}
            if (isMap(data[name])) return data[name]
            say(name, "it is no map")
            return {}
        },
        kept = (name, keep) =>
            Object.fromEntries(
                Object.entries(of(name)).flatMap(([key, value]) => {
                    const good = keep(value, `${name} ${key}`, key)
                    return good === undefined ? [] : [good]
                })
            )
    if (data.api !== undefined && data.api !== 1) say("api", `it is written for the interface ${data.api}, and this is 1`)
    kept("roles", (color, id, role) => {
        if (!palette.ROLES.includes(role)) say(id, "there is no such role")
        else if (!isColor(color)) say(id, `it is not #RRGGBB: ${color}`)
    })
    const light = kept("light", (told, id, key) => {
        if (!isMap(told)) return void say(id, "it is no map")
        const good = Object.entries(told).filter(([name, value]) => {
            const is = COLORS.includes(name) ? isColor(value) : Object.hasOwn(LIGHT, name) && isAmount(value, LIGHT[name])
            if (!is) say(`${id} ${name}`, `it cannot be ${JSON.stringify(value)}`)
            return is
        })
        return [key.includes("/") ? key : `town/${key}`, Object.fromEntries(good)]
    })
    const plan = kept("buildings", (told, id, key) => {
        if (!isMap(told)) return void say(id, "it is no map")
        const how = told.roof && !told.kind ? {...told, kind: undefined} : told
        try {
            // whoever builds something else of it, such as a flat roof, says so in a module
            if (!data.modules?.town) house.planHouse({width: 8, depth: 6, ...how})
        } catch (err) {
            return void say(id, err.message)
        }
        return [key, how]
    })
    const trade = kept("trades", (told, id, key) => {
        if (!isMap(told)) return void say(id, "it is no map")
        const {style, faults: wrong} = readStyle(told)
        for (const {key: name, text} of wrong) say(`${id} ${name}`, text)
        return [key, style]
    })
    const cue = kept("cues", (told, id, key) => (isCue(told) ? [key, told] : void say(id, "it cannot be played")))
    return {slots: {plan, light, trade, cue}, faults}
}

/** What a module is given. base: the slots that are built in, to build on; kit(address): the pieces of a glTF file of the pack's own as arrays by their
 *  names, each painted by the palette; settings: what is set of the look, by the names of its theme.json; doorOf(house): where the layout has its door, in the frame it is built in. */
export const helpersOf = (base, kit, settings = {}) => ({
    ...{meshOf: mesh.meshOf, joined: mesh.joined, randomOf: mesh.randomOf, mesh, parts, roof, house, fitting, marks, palette},
    ...{base, kit, settings: Object.freeze({...settings}), doorOf}
})
/** What a module answers, once it is sure to be slots of builders and none that a pack has no say in. */
export async function slotsOf(makes, base, {kit = null, settings = {}, slots = [...TOWN_SLOTS, ...ROOM_SLOTS]} = {}) {
    if (typeof makes !== "function") throw new Error("the module has no default export that answers its builders")
    const made = await makes(helpersOf(base, kit, settings))
    if (!isMap(made)) throw new Error("the module answers no slots")
    for (const [slot, all] of Object.entries(made)) {
        if (!slots.includes(slot) && !BOTH.includes(slot)) throw new Error(`the module may not bring ${slot}`)
        if (!isMap(all)) throw new Error(`${slot} of the module is no map`)
        if (slot === "trade")
            for (const [name, style] of Object.entries(all))
                for (const {key, text} of readStyle(style || {}).faults)
                    throw new Error(`the trade ${name} of the module: ${key}: ${text}`)
        if (slot === "cue" && !Object.values(all).every(isCue)) throw new Error("a cue of the module cannot be played")
    }
    return made
}
