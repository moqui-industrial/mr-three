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
//   building   kind of the house, or "house"               (house, how) → the arrays of a building (house.mjs, landmarks.mjs)
//   front      id of the house, its emblem                 (mesh, random, built, house, moving): what its trade sets out
//   object     kind of a thing of the street               (object, town) → arrays
//   caster     the same                                    (mesh): what throws its shadow
//   standing   the same                                    (mesh, object, told): what of it is the person's own to read
//   shade      the same                                    (mesh, object, told): what throws the shadow of that
//   ground     land, water, ways, wall, garden, tree, ...  the builder of that name
//   emblem     name                                        (options) → arrays
//   light      town/day, town/dark, room/day, ...          a map, of which a layer may have a part (merged)
//   cue        name                                        the parts of a sound (sounds.mjs)
//   fitting    build, "shape:<shape>"                      (mesh, how) → where books and slips go (fittings.mjs)
//   look       "<kind>/<look>", kind                       {size, draw, ...} (looks.mjs)
//   cast, motion   build                                   () → {still, moving, ...}
//   trade      "*", name                                   a map as TRADES has them (trade-styles.mjs), merged

/** Who comes before whom. Of two in one rank it is the later. */
const RANKS = ["pack", "mod", "base"]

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
    /** All that have one of the keys in a slot, the first to be asked first: [{made, by, key}]. A layer is asked for each key before the next one is. */
    all(slot, ...keys) {
        return this.layers.flatMap(({slots, by}) => {
            const there = slots[slot] || {},
                key = keys.find(one => one != null && Object.hasOwn(there, one))
            return key === undefined ? [] : [{made: there[key], by, key}]
        })
    }
    /** What is there for the first of the keys that anybody has, or null. */
    find(slot, ...keys) {
        return this.all(slot, ...keys)[0]?.made ?? null
    }
    /** Has run(made) build with the first that can: one that throws is reported and the next is asked. Where the last throws, so does this; without
     *  any it answers null. run builds from nothing each time, or what was half drawn would be left. */
    use(slot, keys, run) {
        const all = this.all(slot, ...keys)
        for (const [at, {made, by, key}] of all.entries())
            try {
                return run(made)
            } catch (err) {
                if (at === all.length - 1) throw err
                this.report(`${slot} ${key} of ${by}`, err)
            }
        return null
    }
    /** The same for what builds by itself: calls it with the arguments. */
    build(slot, keys, ...args) {
        return this.use(slot, keys, build => build(...args))
    }
    /** A map that each layer may have a part of, the upper ones over the lower. */
    merged(slot, ...keys) {
        const parts = [...this.layers].reverse().flatMap(({slots}) => keys.map(key => slots[slot]?.[key]))
        return Object.assign({}, ...parts.filter(Boolean))
    }
}
