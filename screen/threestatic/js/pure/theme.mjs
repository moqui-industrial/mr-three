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
// How a world looks and sounds: who builds each thing of it, by its slot and its key there. One registry for all that may say so: at the bottom the look
// that is built in (theme-millrace.mjs, theme-millrace-rooms.mjs), over it what the mods bring, and on top the pack that the person wears. The first that
// has the thing builds it, so what a pack does not know looks as it does without one. All that is put in is taken out again by what `add` answers.
// Never here: the states of a reading, the seal of nothing, the tag of what is late and the marks of the paths, whose meaning no look changes.
//
//   slot       keys, in the order they are asked for       what is there
//   plan       "*", id of the house                        a map: what of its `build` is otherwise (house.mjs), merged
//   building   id of the house, its kind or "house"        (house, how) → the arrays of a building (house.mjs, landmarks.mjs); `blocks`, what the
//                                                          camera keeps out of, and `reach`, what can be clicked besides, are boxes in its own frame
//   front      id of the house, its emblem                 (mesh, random, built, house, moving): what its trade sets out
//   object     kind of a thing of the street               (object, town) → arrays
//   caster     the same                                    (mesh): what throws its shadow
//   standing   the same                                    (mesh, object, told): what of it is the person's own to read
//   shade      the same                                    (mesh, object, told): what throws the shadow of that
//   ground     land, water, ways, wall, garden, tree, ...  the builder of that name (theme-millrace.mjs has them all)
//   emblem     name                                        (options) → arrays
//   light      town/day, town/dark, room/day, ...          a map, of which a layer may have a part (merged)
//   cue        name                                        the parts of a sound (sounds.mjs)
//   fitting    build, "shape:<shape>"                      (mesh, how) → where books and slips go (fittings.mjs)
//   look       "<kind>/<look>", kind                       {size, draw, ...} (looks.mjs)
//   shell      "<part>/<trade>", part                      the builder of a part of a room: floor, foot, wall, partition, door, latch (room-shell.mjs)
//   piece      "wall/<piece>", "floor/<piece>"             (mesh, thing, how): what hangs on a wall or lies about (dressing.mjs)
//   outside    name                                        () → what is around a room, {base, build, around} (outside.mjs)
//   hat        id                                          (mesh, isFar): a hat in place of the village's of that id, on a head of the kit
//   body       id                                          {bones: {bone: (mesh)}, parts: {part of CROWD: (mesh)}}: a body in place of the kit's of that id,
//                                                          near by and far off (figures.mjs)
//   emote      name                                        {seconds, like, bends}: what somebody does as they say that word (figures.mjs)
//   cast, motion   build                                   () → {still, moving, ...}
//   trade      "*", name                                   a map as TRADES has them (trade-styles.mjs), merged

import {meshOf} from "./mesh.mjs"

/** Who comes before whom. Of two in one rank it is the later. */
const RANKS = ["pack", "mod", "base"]
const BASE = RANKS.indexOf("base")

/** What answers arrays: whoever gives something else has not built it. */
const ARRAYS = {
    building: true,
    object: true,
    emblem: true,
    ground: ["land", "ways", "ridges", "tuft", "tree", "greatTree", "garden", "wall", "cottage", "sky", "clouds"],
    shell: ["floor", "foot", "door", "latch"]
}
/** What answers a map with these in it, and what may be there besides. */
const PARTS = {"ground water": ["water", "banks", "verges"], "shell wall": ["wall"], "shell partition": ["solid"]}
const BESIDE = {"shell wall": ["sky"], "shell partition": ["pane"]}
const isArrays = made => !!made && ArrayBuffer.isView(made.positions)
/** Throws where arrays, or those in a map, are none that a card can draw: they come from somebody else's builder, and would be missed only there. */
export function sound(made) {
    if (!made || typeof made !== "object" || ArrayBuffer.isView(made) || Array.isArray(made)) return made
    if (!isArrays(made)) {
        for (const part of Object.values(made)) if (isArrays(part)) sound(part)
        return made
    }
    const {positions, normals, uvs, colors, indices, bounds, triangles} = made,
        count = positions.length / 3,
        isWhole = (list, each) => ArrayBuffer.isView(list) && list.length === count * each && list.every(Number.isFinite)
    if (!isWhole(positions, 3)) throw new Error("its corners are not numbers, three each")
    if (colors ? !isWhole(colors, 4) : !isWhole(normals, 3) || !isWhole(uvs, 2)) throw new Error("a corner has no paint")
    if (!ArrayBuffer.isView(indices) || indices.length % 3 || indices.some(at => !(at < count))) throw new Error("a triangle has no corner") // prettier-ignore
    if (bounds && count && !(isPoint(bounds.min) && isPoint(bounds.max))) throw new Error("it does not say how far it reaches")
    // what is lit by itself alone has neither
    if (!colors && !(triangles === indices.length / 3 && bounds?.min && bounds.max))
        throw new Error("it was not drawn with meshOf")
    return made
}

/** Throws where it is no arrays, or none that a card can draw; answers them. */
export function arrays(made) {
    if (!isArrays(made)) throw new Error("it answers no arrays")
    return sound(made)
}

export const isPoint = at => (Array.isArray(at) || ArrayBuffer.isView(at)) && at.length === 3 && at.every(Number.isFinite)
/** Throws where the boxes that a builder has of its thing are none; there may be none at all. */
export function boxes(all) {
    if (all === undefined || all === null) return all
    if (!Array.isArray(all) || !all.every(box => isPoint(box?.min) && isPoint(box.max)))
        throw new Error("a box of it has no two corners")
    return all
}
/** Throws where a number that a builder may say of its thing is none, or not from low to high. */
export function amount(value, what, low = -20, high = 100) {
    if (value !== undefined && value !== null && !(Number.isFinite(value) && value >= low && value <= high)) throw new Error(`${what} is not from ${low} to ${high} m`) // prettier-ignore
    return value
}
/** Throws where nothing is drawn: a thing that is to be there would be in the way and not be seen. */
export function seen(made) {
    if (!arrays(made).triangles) throw new Error("it draws nothing")
    return made
}

export class Theme {
    /** report(id, err): what one could not build that another then did. */
    constructor(report = () => {}) {
        Object.assign(this, {report, layers: []})
    }
    /** Puts in what somebody brings, {slot: {key: made}}, for as long as they are there: answers what takes out just that, once. rank: "pack", "mod" or
     *  "base"; by: who brings it, for what is said of it. */
    add(rank, slots, by = rank) {
        const place = RANKS.indexOf(rank)
        if (place < 0) throw new Error(`theme: there is no rank ${rank}`)
        const layer = {place, slots, by},
            before = this.layers.findIndex(one => one.place >= place)
        this.layers.splice(before < 0 ? this.layers.length : before, 0, layer)
        return () => {
            this.layers = this.layers.filter(one => one !== layer)
        }
    }
    /** All that have one of the keys in a slot, the first to be asked first: [{made, by, key, place, layer}]. A layer is asked for each key before the
     *  next one is. */
    all(slot, ...keys) {
        return this.layers.flatMap(({slots, by, place}, layer) => {
            const there = slots[slot] || {},
                key = keys.find(one => one != null && Object.hasOwn(there, one))
            return key === undefined ? [] : [{made: there[key], by, key, place, layer}]
        })
    }
    /** What is there for the first of the keys that anybody has, or null. */
    find(slot, ...keys) {
        return this.all(slot, ...keys)[0]?.made ?? null
    }
    /** Has run(made, isBase) build with the first that can: one that throws is reported and the next is asked. Where the last throws, so does this; without
     *  any it answers null. run builds from nothing each time, or what was half drawn would be left. */
    use(slot, keys, run) {
        const makers = this.all(slot, ...keys)
        for (const [at, {made, by, key, place}] of makers.entries())
            try {
                const built = run(made, place === BASE)
                // what is built in is looked at by the specs
                if (place === BASE) return built
                const name = key.split("/")[0],
                    all = ARRAYS[slot],
                    parts = PARTS[`${slot} ${name}`]
                if (all === true || all?.includes(name)) return arrays(built)
                if (parts && !parts.every(part => isArrays(built?.[part]))) throw new Error(`it answers no ${parts.join(", ")}`)
                for (const part of BESIDE[`${slot} ${name}`] || []) if (built[part]) arrays(built[part])
                return sound(built)
            } catch (err) {
                if (at === makers.length - 1) throw err
                this.report(`${slot} ${key} of ${by}`, err)
            }
        return null
    }
    /** The same for what builds by itself: calls it with the arguments. */
    build(slot, keys, ...args) {
        return this.use(slot, keys, build => build(...args))
    }
    /** The same for what draws into a mesh that others draw into as well. What a pack or a mod draws comes in when it is whole. */
    draw(slot, keys, mesh, ...args) {
        const all = this.all(slot, ...keys)
        for (const [at, {made, by, key, place}] of all.entries()) {
            if (place === BASE) return made(mesh, ...args)
            try {
                let told
                mesh.append(sound(meshOf(own => (told = made(own, ...args)))))
                return told
            } catch (err) {
                this.report(`${slot} ${key} of ${by}`, err)
                if (at === all.length - 1) return null
            }
        }
        return null
    }
    /** What goes with a thing, such as what throws its shadow: only from who has the thing too, or comes before them. */
    beside(slot, of, key) {
        const [thing] = this.all(of, key),
            [its] = this.all(slot, key)
        return thing && its && its.layer <= thing.layer ? its.made : null
    }
    /** A map that each layer may have a part of, the upper ones over the lower. */
    merged(slot, ...keys) {
        const parts = [...this.layers].reverse().flatMap(({slots}) => keys.map(key => slots[slot]?.[key]))
        return Object.assign({}, ...parts.filter(Boolean))
    }
}
