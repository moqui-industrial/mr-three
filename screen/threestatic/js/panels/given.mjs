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
// What the presets' panels check a view with. A view comes from a page's attribute or an address, so nothing in it is taken as
// agreed: what is missing or is something else is left out, and the rest is shown.

export const L = (text, values) => globalThis.moqui.t(text, values)

/** A text or a number as text, and "" for anything else. */
export const textOf = value => (typeof value === "string" || typeof value === "number" ? String(value) : "")
export const isNumber = value => typeof value === "number" && Number.isFinite(value)

// metres a picture can be reckoned with: past these its numbers run out
const SIDE = {least: 1e-12, most: 1e12}
/** Three sides in metres that can be drawn, or null. */
export const sizeOf = size =>
    Array.isArray(size) && size.length === 3 && size.every(side => isNumber(side) && side >= SIDE.least && side <= SIDE.most)
        ? size.slice()
        : null

/** The things of a list, each as make(thing) gives it, with a label and an id that no other has. */
export function itemsOf(list, make) {
    const ids = new Set()
    return (Array.isArray(list) ? list : [])
        .filter(item => item && typeof item === "object")
        .map((item, at) => {
            let id = textOf(item.id) || "item " + (at + 1)
            while (ids.has(id)) id += "'"
            ids.add(id)
            return {id, label: textOf(item.label) || id, ...make(item)}
        })
}

export const countOf = value => (value > 0 && value < Infinity ? Math.floor(value) : 0)
